PilotDrop 🚀

Research. Launch. Scale.

PilotDrop is an AI-powered dropshipping research and product-launch toolkit designed to help entrepreneurs research products, discover suppliers, calculate profitability, and generate marketing content from one dashboard.

✨ Features

1. Product Research

- AI-assisted product research.
- Demand, competition, and viral-potential analysis.
- Product insights and trend exploration.

2. Supplier Finder

- Indian and international supplier discovery.
- Supplier research assistance.
- Direct links to supplier marketplaces.

3. Profit Calculator

- Calculate net profit per sale.
- Calculate profit margins.
- Estimate monthly profit.

4. AI Marketing Tools

- AI ad copy generation.
- Marketing angle generation.
- Customer persona creation.
- Viral hook generation.
- SEO-friendly product descriptions.
- UGC video script generation.

5. AI Image Analyzer

- Upload product images.
- AI-assisted product identification and analysis.

6. Export Tools

- Download generated content as TXT.
- Export Shopify-compatible product CSV files.

🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML | Application structure |
| CSS | Styling and layout |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Vercel | Serverless API hosting |
| Groq API | AI functionality |
| Supabase | Database services |
| NOWPayments | Payment processing |

📁 Project Structure

PilotDrop/
│
├── api/
│   ├── _supabase.js
│   ├── _token.js
│   ├── check-payment.js
│   ├── create-payment.js
│   ├── generate-code.js
│   ├── groq-proxy.js
│   ├── nowpayments-webhook.js
│   └── redeem-code.js
│
├── index.html
├── package.json
├── sitemap.xml
└── README.md

⚙️ Environment Variables

The backend requires the following server-side environment variables:

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Groq AI API access |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase access |
| `UNLOCK_SECRET` | Signs and verifies access tokens |
| `NOWPAYMENTS_API_KEY` | Creates payment invoices |
| `NOWPAYMENTS_IPN_SECRET` | Verifies payment webhook signatures |
| `ADMIN_SECRET` | Protects the manual code-generation endpoint |

Security notice: Never expose server-side environment variables or API secrets in frontend JavaScript or public repositories.

🗄️ Database

PilotDrop uses Supabase to store redeemable access codes.

The "codes" table is expected to contain the following fields:

| Column | Purpose |
|---|---|
| `code` | Redeemable access code |
| `plan` | Associated plan |
| `days` | Access duration |
| `payment_ref` | Payment reference |
| `redeemed_at` | Redemption timestamp |
| `redeemed_expires_at` | Access expiration timestamp |

Refer to the backend implementation for the exact database schema and data types.

🔌 API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/groq-proxy` | POST | AI requests through Groq |
| `/api/create-payment` | POST | Create payment invoices |
| `/api/check-payment` | GET | Check generated payment codes |
| `/api/nowpayments-webhook` | POST | Process payment notifications |
| `/api/redeem-code` | POST | Redeem access codes |
| `/api/generate-code` | POST | Generate access codes (admin) |

🚀 Deployment

PilotDrop is structured for deployment on Vercel.

1. Fork or clone this repository.
2. Import the repository into Vercel.
3. Configure the required environment variables.
4. Configure the Supabase database and required table.
5. Configure your NOWPayments webhook settings.
6. Deploy the application.

Important: The payment integration currently references the original PilotDrop Vercel domain. Update the callback and redirect URLs in "api/create-payment.js" if deploying under another domain.

⚠️ Important Notes

- AI-generated research and supplier recommendations are suggestions, not independently verified market data.
- Supplier information should be checked directly with suppliers.
- Payment processing depends on external services.
- The project has not undergone a complete security audit.
- Do not use real payment credentials in development or testing without first validating the payment and redemption flows.

📌 Project Status

PilotDrop is an independently developed SaaS MVP.

The project includes its frontend, serverless API routes, AI integration, database integration, payment functionality, and export features.

Further improvements are planned for security, reliability, documentation, and automated testing.

📄 License

No open-source licence has been specified yet. All rights remain with the respective copyright holders unless otherwise agreed in writing.

---

PilotDrop

Research. Launch. Scale.
