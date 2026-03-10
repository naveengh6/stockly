# Product Requirements Document (PRD)
**Project Name:** AI Real-Time Stock Predictor (1-2 Hour Window)
**Document Version:** 1.0
**Author:** AI Pro Developer

---

## 1. Executive Summary
The goal of this project is to build an automated, event-driven trading intelligence system that predicts short-term stock price direction (Grow or Lose) over a 1 to 2-hour horizon. It achieves this by fusing quantitative market momentum data with qualitative, real-time news sentiment analyzed by a local Large Language Model (LLM). 

## 2. Hardware & Infrastructure Constraints
The system is explicitly designed to operate efficiently on self-hosted infrastructure to ensure data privacy and eliminate per-token API costs.
* **Compute:** Self-hosted server equipped with 1x NVIDIA Tesla T4 GPU (16GB VRAM).
* **AI Engine:** Ollama running quantized 4-bit/8-bit models (e.g., `llama3.1:8b` or `deepseek-r1:8b`) to prevent Out-Of-Memory (OOM) errors.
* **Orchestration:** n8n (Node-Based Workflow Automation) handling API polling, data manipulation, and event triggers.
* **Storage:** PostgreSQL deployed via Docker Compose with persistent volumes.

## 3. System Architecture
The application utilizes an Event-Driven Architecture divided into three asynchronous pipelines running inside n8n:

### Pipeline 1: Qualitative News Sentiment (The "Ear")
* **Trigger:** 5-minute cron schedule or Webhook.
* **Ingestion:** Fetches recent press releases and financial news via APIs (e.g., Finnhub, Polygon).
* **Processing:** Articles are split and fed sequentially into Ollama. 
* **Inference:** The LLM acts as a financial analyst, evaluating the news impact on the specific ticker.
* **Output:** Strictly formatted JSON containing `ticker`, `prediction` (GROW/LOSE), `confidence` (0.0-1.0), and `reasoning`.
* **Storage:** Inserts the JSON payload into the `stock_sentiment` table in PostgreSQL.

### Pipeline 2: Quantitative Market Data (The "Eye")
* **Trigger:** 5 to 15-minute cron schedule.
* **Ingestion:** Fetches live L1 data (price, volume) and indicators (VWAP, moving averages) via broker APIs (e.g., Alpaca).
* **Processing:** Calculates immediate momentum (e.g., current price vs. 1-hour moving average, volume spikes).
* **Storage:** Upserts current market state into PostgreSQL.

### Pipeline 3: Fusion & Alert Engine (The "Brain")
* **Trigger:** Database row update or subsequent cron schedule.
* **Processing:** Queries PostgreSQL for the last 2 hours of sentiment scores and the latest market momentum data.
* **Decision Logic:** Fuses the technical state with the LLM reasoning either via algorithmic weighting or a final LLM evaluation prompt.
* **Action:** Dispatches real-time alerts via Telegram, Discord, or Email with the final prediction and the AI's summarized reasoning.

## 4. Database Schema
Optimized for rapid time-series lookups using a PostgreSQL relational database.
* **Table:** `stock_sentiment`
* **Fields:** `id` (PK), `ticker` (VARCHAR), `prediction` (VARCHAR), `confidence` (NUMERIC), `reasoning` (TEXT), `created_at` (TIMESTAMP).
* **Indexing:** Composite index on `(ticker, created_at DESC)` to ensure rapid retrieval of the 2-hour rolling window.

## 5. Technology Stack
* **Workflow Automation:** n8n
* **Database:** PostgreSQL 16 (Dockerized)
* **Local AI Inference:** Ollama 
* **LLM Models:** `llama3.1:8b` (JSON formatting), `deepseek-r1:8b/14b` (Logical reasoning)
* **Market APIs (Proposed):** Alpaca, Polygon.io, Finnhub
* **Notification Layer:** Telegram API / Discord Webhooks

## 6. Risks & Mitigation
1. **Efficient Market Hypothesis (EMH):** High-frequency trading bots process news in milliseconds. 
   * *Mitigation:* The system targets the secondary retail/institutional reaction wave (1-2 hours) rather than the microsecond spike.
2. **GPU VRAM Exhaustion:** The Tesla T4 is limited to 16GB.
   * *Mitigation:* n8n workflow uses an `Item Lists` node to split arrays and feed articles into Ollama one at a time. Context windows (`num_ctx`) are strictly limited.
3. **LLM Hallucination:** Models may invent sentiment for unrelated news.
   * *Mitigation:* Low temperature setting (`0.1`) and strict system prompting requiring a confidence score. Low-confidence outputs (< 0.5) are discarded by the Fusion Engine.

## 7. Future Enhancements (Phase 2)
* Transition from polling APIs to WebSocket ingestion for microsecond latency.
* Implement a Time Series Foundation Model (e.g., Google TimesFM) alongside the LLM for purely mathematical forecasting.
* Automated backtesting module to track the accuracy of the `prediction` vs. actual 2-hour price action.