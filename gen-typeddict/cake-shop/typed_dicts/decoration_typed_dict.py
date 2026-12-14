from __future__ import annotations

from .inscription_typed_dict import InscriptionTypedDict
from .topper_typed_dict import TopperTypedDict


type DecorationTypedDict = TopperTypedDict | InscriptionTypedDict
