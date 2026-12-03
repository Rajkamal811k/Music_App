from functools import lru_cache

from fastapi import HTTPException, status
from supabase import create_client, Client

from app.core.config import settings


@lru_cache
def get_supabase_client() -> Client:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SECRET_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase Storage is not configured",
        )

    return create_client(
        settings.SUPABASE_URL,
        settings.SUPABASE_SECRET_KEY,
    )


def upload_audio_file(
    file_path: str,
    file_data: bytes,
):
    client = get_supabase_client()

    return client.storage.from_(
        settings.SUPABASE_STORAGE_BUCKET
    ).upload(
        path=file_path,
        file=file_data,
        file_options={
            "content-type": "audio/mpeg",
            "upsert": "false",
        },
    )


def delete_audio_file(file_path: str):
    client = get_supabase_client()

    return client.storage.from_(
        settings.SUPABASE_STORAGE_BUCKET
    ).remove([file_path])


def create_audio_signed_url(file_path: str) -> str:
    client = get_supabase_client()

    response = client.storage.from_(
        settings.SUPABASE_STORAGE_BUCKET
    ).create_signed_url(
        path=file_path,
        expires_in=settings.SUPABASE_SIGNED_URL_EXPIRES_SECONDS,
    )

    signed_url = (
        response.get("signedURL")
        or response.get("signedUrl")
    )

    if not signed_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not generate playback URL",
        )

    return signed_url