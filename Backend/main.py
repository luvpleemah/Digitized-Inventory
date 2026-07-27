from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks, Query
from fastapi.responses import FileResponse
from sqlalchemy import Column, Integer, String, Float, create_engine, desc, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
import bcrypt, jwt, random, smtplib, pandas as pd, os
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

# --- CONFIGURATION ---
SMTP_EMAIL = os.getenv("adepegbaharleemat@gmail.com")
SMTP_PASSWORD = os.getenv("amkn gmnf onxu bswa")
SECRET_KEY = os.getenv("HALIMAT_SECURE_ENTERPRISE_2026")
ALGORITHM = "HS256"
engine = create_engine("sqlite:///./digitized_inventory.db", connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# --- MODELS ---
class User(Base):
    __tablename__ = "users"; id = Column(Integer, primary_key=True); email = Column(String, unique=True); hashed_password = Column(String); role = Column(String)

class Product(Base):
    __tablename__ = "products"; id = Column(Integer, primary_key=True); sku = Column(String, unique=True); name = Column(String); stock = Column(Integer); reorder_point = Column(Integer)

class OTPRecord(Base):
    __tablename__ = "otp_records"; id = Column(Integer, primary_key=True); email = Column(String); code = Column(String); expiry = Column(DateTime)

class StockLog(Base):
    __tablename__ = "stock_logs"; id = Column(Integer, primary_key=True); sku = Column(String); actor = Column(String); action = Column(String); quantity = Column(Integer); timestamp = Column(String)

Base.metadata.create_all(bind=engine)
app = FastAPI(); oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# --- UTILS ---
def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

def send_mail(subject, recipient, body):
    print(f"\n--- 📧 DISPATCHING TO {recipient}: {body} ---\n")
    msg = EmailMessage(); msg.set_content(body); msg['Subject'] = subject
    msg['From'] = SMTP_EMAIL; msg['To'] = recipient
    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
            server.login(SMTP_EMAIL, SMTP_PASSWORD); server.send_message(msg)
    except Exception as e: print(f"Mail Fail: {e}")

# --- AUTH & MFA (Matches your handleAuth exactly) ---

@app.post("/request-otp")
async def request_otp(data: dict, bg: BackgroundTasks):
    email = data['email'].lower().strip()
    code = str(random.randint(100000, 999999))
    db = SessionLocal()
    db.query(OTPRecord).filter(OTPRecord.email == email).delete()
    db.add(OTPRecord(email=email, code=code, expiry=datetime.now(timezone.utc)+timedelta(minutes=10)))
    db.commit(); db.close()
    bg.add_task(send_mail, "Security Verification", email, f"Your code: {code}")
    return {"ok": True}

@app.post("/register")
def register(user: dict, db: Session = Depends(get_db)):
    email = user['email'].lower().strip()
    otp_rec = db.query(OTPRecord).filter(OTPRecord.email == email, OTPRecord.code == user['otp']).first()
    if not otp_rec: raise HTTPException(400, "Verification Failed")
    h = bcrypt.hashpw(user['password'].encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    db.add(User(email=email, hashed_password=h, role=user['role'].lower()))
    db.commit(); return {"ok": True}

@app.post("/token")
def login(f: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db), otp_code: str = Query(None)):
    email = f.username.lower().strip()
    u = db.query(User).filter(User.email == email).first()
    
    if not u or not bcrypt.checkpw(f.password.encode('utf-8'), u.hashed_password.encode('utf-8')):
        raise HTTPException(status_code=401, detail="Wrong Credentials")
    
    # Check if this is the first click or the OTP verification
    if not otp_code:
        raise HTTPException(status_code=202, detail="MFA_REQUIRED")

    otp_rec = db.query(OTPRecord).filter(OTPRecord.email == email, OTPRecord.code == otp_code).first()
    if not otp_rec: raise HTTPException(401, "Invalid OTP Code")

    t = jwt.encode({"sub": u.email, "role": u.role, "exp": datetime.now(timezone.utc)+timedelta(hours=24)}, SECRET_KEY, ALGORITHM)
    return {"access_token": t, "token_type": "bearer"}

# --- INVENTORY OPS ---

@app.get("/catalog")
def catalog(db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    if pay['role'] == 'supplier': 
        return db.query(Product).filter(Product.stock <= Product.reorder_point).all()
    return db.query(Product).all()

@app.get("/")
def root():
    return {"message": "Digitized Inventory API is running!"}

@app.patch("/inventory/{sku}")
async def adjust(sku: str, change: int, bg: BackgroundTasks, db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    p = db.query(Product).filter(Product.sku == sku).first()
    if p.stock + change < 0: raise HTTPException(400, "Stock too low")
    p.stock += change
    
    ts = datetime.now().strftime("%Y-%m-%d %H:%M")
    db.add(StockLog(sku=sku, actor=pay['sub'], action="ADJUSTED", quantity=change, timestamp=ts))
    
    # 🔔 AUTO-ALERT TO ADMIN
    if p.stock <= p.reorder_point:
        admins = db.query(User).filter(User.role == "admin").all()
        for a in admins:
            bg.add_task(send_mail, f"LOW STOCK: {sku}", a.email, f"Asset {p.name} is low ({p.stock})")
            
    db.commit(); return {"ok": True}

@app.post("/products")
def add_product(p: dict, db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    pay = jwt.decode(t, SECRET_KEY, [ALGORITHM])
    if pay['role'] not in ['admin', 'manager']: raise HTTPException(403)
    new_p = Product(sku=p['sku'], name=p['name'], stock=p['stock'], reorder_point=p['reorder'])
    db.add(new_p)
    ts = datetime.now().strftime("%Y-%m-%d %H:%M")
    db.add(StockLog(sku=p['sku'], actor=pay['sub'], action="REGISTERED", quantity=p['stock'], timestamp=ts))
    db.commit(); return {"ok": True}

@app.get("/logs")
def logs(db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    return db.query(StockLog).order_by(desc(StockLog.id)).limit(20).all()

@app.delete("/products/{sku}")
def delete_p(sku: str, db: Session = Depends(get_db), t: str = Depends(oauth2_scheme)):
    p = db.query(Product).filter(Product.sku == sku).first()
    db.delete(p); db.commit(); return {"ok": True}

# --- DYNAMIC EXPORTS (Matches your handleExport function) ---

@app.get("/export/{kind}/{format}")
def export_data(kind: str, format: str, db: Session = Depends(get_db)):
    # 1. Choose Data
    if kind == "products":
        data = db.query(Product).all()
        df = pd.DataFrame([{"SKU": i.sku, "Name": i.name, "Stock": i.stock} for i in data])
    else:
        data = db.query(StockLog).all()
        df = pd.DataFrame([{"Actor": i.actor, "Action": i.action, "SKU": i.sku, "Time": i.timestamp} for i in data])

    # 2. Choose Format
    if format == "excel":
        path = "export.xlsx"
        df.to_excel(path, index=False)
        return FileResponse(path, filename=f"Digitized_{kind}.xlsx")
    else:
        path = "export.pdf"
        c = canvas.Canvas(path, pagesize=letter)
        c.drawString(100, 750, f"DIGITIZED INVENTORY - {kind.upper()} REPORT")
        y = 700
        for index, row in df.head(30).iterrows():
            c.drawString(100, y, str(row.to_dict()))
            y -= 20
        c.save()
        return FileResponse(path, filename=f"Digitized_{kind}.pdf")