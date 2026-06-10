from pydantic import BaseModel, EmailStr
from typing import Optional

# 1. Used for adding a new product
class ProductCreate(BaseModel):
    sku: str
    name: str
    description: Optional[str] = None
    category: str
    price: float
    initial_stock: int
    reorder_point: int

# 2. Used for showing product/inventory data to the user
class InventoryDisplay(BaseModel):
    sku: str
    name: str
    current_stock: int
    reorder_point: int
    status: str

    class Config:
        from_attributes = True

# 3. Used when a user registers (Sign up)
class UserCreate(BaseModel):
    email: str
    password: str
    role: str # 'admin', 'manager', or 'staff'

# 4. Used to send user data back (without the password!)
class UserResponse(BaseModel):
    email: str
    role: str

    class Config:
        from_attributes = True

# 5. Used for the Login Token
class Token(BaseModel):
    access_token: str
    token_type: str