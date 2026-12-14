from __future__ import annotations

from .._models import BaseModel


class UpdateApiCakesCakeIdPhotoBody(BaseModel):
    file: str

    caption: str | None = None

