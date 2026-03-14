CREATE TABLE IF NOT EXISTS stock_sentiment (
    id SERIAL PRIMARY KEY,
    ticker VARCHAR(10) NOT NULL,
    user_email VARCHAR(255), -- NULL for general market feed, populated for tracked tickers
    prediction VARCHAR(10) NOT NULL, -- GROW or LOSE
    confidence NUMERIC(4,3) NOT NULL, -- 0.000 to 1.000
    reasoning TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stock_sentiment_ticker_created_at
ON stock_sentiment (ticker, created_at DESC);

CREATE TABLE IF NOT EXISTS market_data (
    ticker VARCHAR(10) PRIMARY KEY,
    price NUMERIC(10,2) NOT NULL,
    volume BIGINT NOT NULL,
    momentum NUMERIC(10,2) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tracked_tickers (
    ticker VARCHAR(10) PRIMARY KEY,
    added_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    role VARCHAR(50) DEFAULT 'user', -- 'admin' or 'user'
    status VARCHAR(50) DEFAULT 'pending', -- 'pending' or 'active'
    group_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
