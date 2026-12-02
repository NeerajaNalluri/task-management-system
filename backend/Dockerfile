# Backend container: Flask API served by gunicorn on port 5000
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install libraries first, so Docker can reuse this layer when only code changes
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY . .

EXPOSE 5000

# Create tables + starter data (safe to repeat), then start the API
CMD ["sh", "-c", "python seed.py && exec gunicorn --bind 0.0.0.0:5000 --workers 2 --access-logfile - app:app"]
