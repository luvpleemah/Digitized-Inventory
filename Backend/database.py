from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# This is the "Address" of our database. 
# For now, we use SQLite (a local file) so it's easy to build. 
# Later, we can change this one line to point to AWS RDS!
SQLALCHEMY_DATABASE_URL = "sqlite:///./inventory.db"

# The Engine is the part that actually executes the SQL commands
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)

# Each time we talk to the DB, we open a "Session"
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# This is the base class that our models will inherit from
Base = declarative_base()