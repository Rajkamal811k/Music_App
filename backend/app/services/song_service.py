from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.song import Song
from app.models.user import User
from app.models.enums import UserRole

from app.schemas.song import SongCreate, SongUpdate

from app.repositories import song_repository
from app.repositories import album_repository
from uuid import uuid4
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import User
from app.services import storage_service


def create_song(
    db: Session,
    data: SongCreate,
    current_user: User,
):
    # Validate album ownership if an album was selected.
    if data.album_id is not None:
        album = album_repository.get_album_by_id(
            db,
            data.album_id,
        )

        if not album:
            raise HTTPException(
                status_code=404,
                detail="Album not found",
            )

        if album.creator_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="You can only add songs to your own albums",
            )

    song = Song(
        title=data.title,
        lyrics=data.lyrics,
        genre=data.genre,
        duration_seconds=data.duration_seconds,
        album_id=data.album_id,
        creator_id=current_user.id,
    )

    return song_repository.create_song(db, song)


def get_song(db: Session, song_id: int):
    song = song_repository.get_song_by_id(db, song_id)

    if not song or not song.is_active:
        raise HTTPException(
            status_code=404,
            detail="Song not found",
        )

    return song


def get_songs(db: Session, skip: int = 0, limit: int = 10):
    return song_repository.get_all_songs(
        db,
        skip,
        limit,
    )


def get_my_songs(
    db: Session,
    current_user: User,
    skip: int = 0,
    limit: int = 10,
):
    return song_repository.get_songs_by_creator(
        db,
        current_user.id,
        skip,
        limit,
    )


def update_song(
    db: Session,
    song_id: int,
    data: SongUpdate,
    current_user: User,
):
    song = get_song(db, song_id)

    if song.creator_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only update your own songs",
        )

    update_data = data.model_dump(exclude_unset=True)

    # Validate the new album if album_id is being changed.
    if "album_id" in update_data and update_data["album_id"] is not None:
        album = album_repository.get_album_by_id(
            db,
            update_data["album_id"],
        )

        if not album:
            raise HTTPException(
                status_code=404,
                detail="Album not found",
            )

        if album.creator_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="You can only assign songs to your own albums",
            )

    for field, value in update_data.items():
        setattr(song, field, value)

    return song_repository.update_song(db, song)


def delete_song(
    db: Session,
    song_id: int,
    current_user: User,
):
    song = get_song(db, song_id)

    is_owner = song.creator_id == current_user.id
    is_admin = current_user.role == UserRole.ADMIN

    if not is_owner and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="You cannot delete this song",
        )

    song_repository.deactivate_song(db, song)

    return {"message": "Song deactivated successfully"}
def upload_song_audio(
    db: Session,
    song_id: int,
    file: UploadFile,
    current_user: User,
):
    song = get_song(db, song_id)

    # Only the song owner can upload audio.
    if song.creator_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You can only upload audio for your own songs",
        )

    # Validate file extension.
    if Path(file.filename or "").suffix.lower() != ".mp3":
        raise HTTPException(
            status_code=400,
            detail="Only MP3 files are allowed",
        )

    # Validate content type.
    allowed_types = {
        "audio/mpeg",
        "audio/mp3",
        "application/octet-stream",
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Invalid audio content type",
        )

    # Read file with size limit.
    max_size = settings.MAX_AUDIO_FILE_SIZE_MB * 1024 * 1024
    file_data = file.file.read(max_size + 1)

    if len(file_data) > max_size:
        raise HTTPException(
            status_code=413,
            detail="Audio file exceeds the maximum allowed size",
        )

    # Basic MP3 signature validation.
    has_id3_header = file_data.startswith(b"ID3")

    has_mpeg_frame = (
        len(file_data) >= 2
        and file_data[0] == 0xFF
        and (file_data[1] & 0xE0) == 0xE0
    )

    if not (has_id3_header or has_mpeg_frame):
        raise HTTPException(
            status_code=400,
            detail="Invalid MP3 file",
        )

    # Generate a unique storage path.
    new_path = (
        f"creator_{current_user.id}/{uuid4().hex}.mp3"
    )

    old_path = song.audio_storage_path

    # Upload to Supabase Storage.
    storage_service.upload_audio_file(
        new_path,
        file_data,
    )

    # Save storage path in PostgreSQL.
    try:
        song.audio_storage_path = new_path

        db.commit()
        db.refresh(song)

    except Exception:
        db.rollback()

        try:
            storage_service.delete_audio_file(new_path)
        except Exception:
            pass

        raise

    # Remove old audio after successful replacement.
    if old_path:
        try:
            storage_service.delete_audio_file(old_path)
        except Exception:
            pass

    return song




def get_song_playback_url(
    db: Session,
    song_id: int,
):
    song = get_song(db, song_id)

    if not song.audio_storage_path:
        raise HTTPException(
            status_code=404,
            detail="Audio has not been uploaded for this song",
        )

    playback_url = storage_service.create_audio_signed_url(
        song.audio_storage_path
    )

    return {
        "song_id": song.id,
        "playback_url": playback_url,
        "expires_in_seconds": (
            settings.SUPABASE_SIGNED_URL_EXPIRES_SECONDS
        ),
    }