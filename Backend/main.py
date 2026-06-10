from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, create_engine, desc
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session, relationship
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
import bcrypt, jwt, random
from datetime import datetime, timedelta, timezone

# 1. DATABASE ARCHITECTURE
engine = create_engine("sqlite:///./digitized_inventory.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String, unique=True)
    hashed_password = Column(String)
    role = Column(String) # admin, manager, staff, supplier

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True)
    sku = Column(String, unique=True)
    name = Column(String); category = Column(String); price = Column(Float)
    stock = Column(Integer); reorder_point = Column(Integer)

class StockLog(Base):
    __tablename__ = "stock_logs"
    id = Column(Integer, primary_key=True)
    sku = Column(String); actor = Column(String); action = Column(String)
    quantity = Column(Integer); timestamp = Column(DateTime, default=datetime.utcnow)

class OTPRecord(Base):
    __tablename__ = "otp_records"
    id = Column(Integer, primary_key=True)
    email = Column(String); code = Column(String); expiry = Column(DateTime)

Base.metadata.create_all(bind=engine)

# 2. SECURITY & AUTH CONFIG
SECRET_KEY = "ENTERPRISE_SECRET_KEY"; ALGORITHM = "HS256"
app = FastAPI(title="Digitized Inventory System")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

# 3. DOMAIN LOGIC ENDPOINTS
@app.post("/request-otp")
def request_otp(data: dict, db: Session = Depends(get_db)):
    email = data.get("email")
    code = str(random.randint(100000, 999999))
    expiry = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.query(OTPRecord).filter(OTPRecord.email == email).delete()
    db.add(OTPRecord(email=email, code=code, expiry=expiry))
    db.commit()
    print(f"\n--- 🔐 SECURITY ALERT: OTP FOR {email} IS [{code}] (Expires in 10m) ---\n")
    return {"status": "sent"}

@app.post("/register")
def register(user: dict, db: Session = Depends(get_db)):
    otp = db.query(OTPRecord).filter(OTPRecord.email == user['email'], OTPRecord.code == user['otp'], OTPRecord.expiry > datetime.now(timezone.utc)).first()
    if not otp: raise HTTPException(400, "Invalid or Expired OTP")
    hashed = bcrypt.hashpw(user['password'].encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    db.add(User(email=user['email'], hashed_password=hashed, role=user['role']))
    db.query(OTPRecord).filter(OTPRecord.email == user['email']).delete()
    db.commit(); return {"ok": True}

@app.post("/token")
def login(f: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    u = db.query(User).filter(User.email == f.username).first()
    if not u or not bcrypt.checkpw(f.password.encode('utf-8'), u.hashed_password.encode('utf-8')): raise HTTPException(401)
    t = jwt.encode({"sub": u.email, "role": u.role, "exp": datetime.now(timezone.utc) + timedelta(hours=24)}, SECRET_KEY, ALGORITHM)
    return {"access_token": t, "token_type": "bearer"}

@app.get("/catalog")
def get_catalog(db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    if pay['role'] == "supplier":
        return db.query(Product).filter(Product.stock <= Product.reorder_point).all()
    return db.query(Product).all()

@app.post("/products")
def add_product(p: dict, db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    if pay['role'] not in ['admin', 'manager']: raise HTTPException(403)
    new_p = Product(sku=p['sku'], name=p['name'], category=p['category'], price=p['price'], stock=p['stock'], reorder_point=p['reorder'])
    db.add(new_p); db.add(StockLog(sku=p['sku'], actor=pay['sub'], action="INITIAL_REG", quantity=p['stock']))
    db.commit(); return {"ok": True}

@app.patch("/inventory/{sku}")
def adjust_stock(sku: str, change: int, db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    p = db.query(Product).filter(Product.sku == sku).first()
    p.stock += change
    if p.stock <= p.reorder_point: print(f"--- 🚨 LOW STOCK ALERT: {p.name} ({sku}) ---")
    db.add(StockLog(sku=sku, actor=pay['sub'], action="ADJUST", quantity=change))
    db.commit(); return {"ok": True}

@app.get("/logs")
def get_logs(db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    if pay['role'] != 'admin': raise HTTPException(403)
    return db.query(StockLog).order_by(desc(StockLog.id)).limit(50).all()