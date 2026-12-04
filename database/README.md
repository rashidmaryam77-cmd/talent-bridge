# Talent Bridge AI – Database Setup Guide

## 1. Overview

This folder contains the database implementation for the Autonomous AI Talent & Opportunity Matching Platform.

The database uses:
- Python
- SQLite
- SQLAlchemy ORM
- Alembic (installed; migration configuration is not yet set up)

The database consists of 20 tables representing users, job seeker profiles, CVs, skills, organizations, vacancies, matching results, applications, interviews, notifications, and audit events.

## 2. Requirements

Before setting up the database, install:

- Python
- Required Python packages listed in `requirements.txt`
- DB Browser for SQLite (optional, for viewing the database)

## 3. Project Structure

- `backend/database/models/` – Contains all 20 SQLAlchemy ORM model files.
- `backend/database/connection.py` – Configures the SQLite database connection, engine, session, and Base.
- `backend/database/init_db.py` – Creates all database tables.
- `backend/database/talent_bridge_ai.db` – Initial SQLite database file.
- `Autonomous_AI_Talent_Platform_Database_Data_Dictionary_Updated.docx` – Database documentation.

## 4. Setting Up the Database

### Step 1: Open the project folder

Extract the ZIP file and open the project root folder in your terminal.

### Step 2: Create a virtual environment

```powershell
python -m venv .venv
```

### Step 3: Activate the virtual environment

```powershell
.\.venv\Scripts\Activate.ps1
```

### Step 4: Install dependencies

```powershell
python -m pip install -r requirements.txt
```

### Step 5: Initialize the database

From the project root, run:

```powershell
python -m backend.database.init_db
```

This creates the SQLite database and its 20 tables if they do not already exist.

The database is saved inside:

`backend/database/talent_bridge_ai.db`

## 5. Viewing the Database

Open DB Browser for SQLite.

1. Select Open Database.
2. Navigate to `backend/database/`.
3. Select `talent_bridge_ai.db`.
4. Open the Database Structure tab to view the tables and columns.

## 6. Important Notes

- The SQLAlchemy models are the source of truth for the database structure.
- Each developer can create their own local SQLite database.
- The database currently contains no sample records.
- `create_all()` creates missing tables but does not automatically update existing tables when models change.
- Alembic migrations can be configured and used when future schema changes are required.
- Do not commit or share private credentials or `.env` files.

## 7. Database Connection

The database connection and SQLAlchemy session configuration are handled in `backend/database/connection.py`.

The `get_db()` function is available for use by the backend API when connecting FastAPI to the database.