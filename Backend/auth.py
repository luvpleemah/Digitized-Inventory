from passlib.context import CryptContext
from datetime import datetime, timedelta
from jose import jwt

# Settings for Security
SECRET_KEY = "SUPER_SECRET_KEY_CHANGE_THIS_LATER" # In production, use AWS Secrets Manager
ALGORITHM = "HS256"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def get_password_hash(password):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

# This creates the "Passport" (JWT Token) for the user
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=30)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)