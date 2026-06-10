from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from database import Base
import datetime
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    sku = Column(String, unique=True, index=True)
    name = Column(String, index=True)
    description = Column(String)
    category = Column(String, index=True) # e.g., 'Laptop', 'GPU', 'RAM'
    price = Column(Float)
    
    # OOP Relationship: A Product "owns" an Inventory record
    inventory = relationship("Inventory", back_populates="product", uselist=False)

class Inventory(Base):
    __tablename__ = "inventory"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    current_stock = Column(Integer, default=0)
    reorder_point = Column(Integer, default=10)
    last_updated = Column(DateTime, default=datetime.datetime.utcnow)

    # Link back to the product
    product = relationship("Product", back_populates="inventory")

    # OOP Logic: A method to check if this specific item is low
    def is_low_stock(self):
        return self.current_stock <= self.reorder_point