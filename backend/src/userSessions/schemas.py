from pydantic import BaseModel
from datetime import datetime


class UserSessionBase(BaseModel):
    refresh_token: str
    device_info: str


class UserSessionCreate(UserSessionBase):
    ...

class UserSessionUpdate(BaseModel):
    refresh_token: None | str = None
    device_info: None | str = None
    
    
class UserSessionRead(UserSessionBase):
    id: int
    user_id: int
    