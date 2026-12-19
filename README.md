# FinWise AI – Personal Finance Management Platform

FinWise AI is a full-stack personal finance management application that helps users track income and expenses, analyze spending patterns, explore IPOs, manage investment applications, and receive AI-powered financial insights.

## 🚀 Features

- **User Authentication:** Secure registration and login with HTTP-only cookie-based authentication.
- **Dashboard:** View financial summaries and spending insights.
- **Expense Management:** Add, view, update, delete, and filter expenses.
- **Income Management:** Track and manage income transactions.
- **Financial Reports:** Analyze monthly income, expenses, category-wise spending, and financial statistics.
- **IPO Explorer:** Explore upcoming, open, closed, and listed IPOs with detailed information.
- **Investor Profiles:** Securely manage investor profiles with encrypted PAN information and masked responses.
- **IPO Applications:** Record and manage IPO applications.
- **IPO Allotment Checker:** Check IPO allotment status through the available verification workflow.
- **AI Finance Assistant:** Get AI-powered financial insights and budgeting suggestions using Google Gemini.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend UI |
| Vite | Development and build tool |
| React Router | Client-side routing |
| Recharts | Financial charts and visualizations |
| JavaScript | Application logic |
| Fetch API | Backend communication |
| Express.js | Backend API |
| MongoDB | Database |
| Google Gemini API | AI-powered assistant |

## 📁 Project Structure

```text
src/
├── components/     # Reusable UI components
├── context/        # Authentication context
├── Layouts/        # Application layouts
├── pages/          # Application pages
├── services/       # API and service functions
├── App.jsx         # Application routes
├── main.jsx        # Application entry point
└── index.css       # Global styles
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/rahul06112003-pixel/expense-tracker-frontend.git
```

### 2. Navigate to the project directory

```bash
cd expense-tracker-frontend
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the root directory:

```env
VITE_API_URL=http://localhost:3000
```

Replace the URL with your deployed backend URL when connecting to the production API.

### 5. Start the development server

```bash
npm run dev
```

The application will generally be available at:

```text
http://localhost:5173
```

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

## 🔗 Related Repository

**Backend Repository:**  
https://github.com/rahul06112003-pixel/expense-tracker-api

The backend provides REST APIs for authentication, financial transactions, reports, IPO management, and the AI finance assistant.

## 🔐 Security

- HTTP-only cookies for authentication.
- Secure communication with the backend API.
- Protected application routes.
- No sensitive backend API keys stored in frontend code.

**Note:** Frontend environment variables prefixed with `VITE_` are exposed in the browser build. Never store private API keys or secrets in them.

---

**FinWise AI – Manage Your Money Smarter with AI.**
