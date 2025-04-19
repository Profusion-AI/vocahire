# <img src="/api/placeholder/40/40" alt="VocaHire Logo" /> VocaHire Coach

[![Next.js](https://img.shields.io/badge/built%20with-Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![OpenAI](https://img.shields.io/badge/powered%20by-OpenAI%20Realtime-412991?style=for-the-badge&logo=openai&logoColor=white)](https://openai.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

> **_🔊 Practice interviews with an AI coach that gives instant, personalized feedback_**

VocaHire Coach is a real-time, voice-driven AI interview coach accessible through your web browser. Upload your resume, specify your target role, and engage in natural voice conversations with an AI interviewer tailored to your background. Get instant feedback on your delivery and content to help you ace your next job interview.

![VocaHire Demo](/api/placeholder/800/400)

## ✨ Features

- **Real-time Voice Interviews** - Engage in natural speech-to-speech conversations with AI interviewers
- **Personalized Experience** - Upload your resume and job descriptions for tailored interview questions
- **Instant Feedback** - Receive immediate analysis on your interview performance
- **Privacy-First Design** - Your data is secure, with transparent usage policies
- **Web-Based** - No downloads required, access from any modern browser
- **Freemium Model** - Core features available for free, premium insights for subscribers

## 🚀 Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm or yarn
- OpenAI API key

### Installation

1. Clone the repository:

```bash
git clone https://github.com/yourusername/vocahire-coach.git
cd vocahire-coach/web
```

2. Install dependencies:

```bash
npm install
# or
yarn install
```

3. Set up environment variables:

Create a `.env.local` file in the web directory:

```
OPENAI_API_KEY=your_openai_api_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
# Add other required environment variables
```

4. Start the development server:

```bash
npm run dev
# or
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to see the application.

## 🐳 Docker Support

### Build and Run (Production)

```bash
docker build -t vocahire-web .
docker run -p 3000:3000 --env-file .env vocahire-web
```

### Using Docker Compose (Recommended)

From the root `vocahire-coach` directory:

```bash
docker compose up --build web
```

The app will be available at [http://localhost:3000](http://localhost:3000).

## 🏗️ Architecture

VocaHire Coach integrates several cutting-edge technologies:

```mermaid
flowchart TD
    subgraph User_Device
        A[Browser SPA]
        A -->|WebRTC + Ephemeral Token| B(OpenAI Realtime API)
        A -->|HTTP| C(Backend Server)
    end

    subgraph Cloud
        C -->|Mint Ephemeral Token| B
        C -->|NLP Resume Parsing| D(NLP Module)
        C -->|Store Data| E(Database)
        C -->|Payment/Auth| F(Auth & Billing)
        C -->|Generate Feedback| G(Analytics Engine)
    end

    B -->|AI Voice Response| A
    C -->|Feedback Data| A
    D --> C
    G --> C
    F --> C
    E --> C
```

## 💻 Technologies Used

- **Frontend**: Next.js, React, TypeScript, Tailwind CSS
- **Voice Technology**: OpenAI Realtime API, WebRTC
- **Authentication**: NextAuth.js
- **Database**: PostgreSQL with Prisma ORM
- **Payment Processing**: Stripe
- **Analytics**: Custom NLP and feedback engine
- **Deployment**: Docker, Vercel-ready

## 📘 Usage Flow

1. **Sign up** and optionally upload your resume and job description
2. **Start a mock interview** and grant microphone access
3. **Answer questions** asked by the AI interviewer
4. **Receive feedback** on your performance with actionable insights
5. **Practice regularly** to improve your skills
6. **Upgrade to premium** for detailed analytics and advanced features

## 🔒 Privacy

VocaHire Coach is built with privacy by design:
- Resume and job descriptions are used only for personalizing your experience
- Audio is processed in real-time and not stored by default
- Clear data usage policies that respect your privacy
- No data selling

## 🤝 Contributing

Contributions are welcome! Please see our [Contributing Guidelines](CONTRIBUTING.md) for more details.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgements

- OpenAI for the Realtime API
- Next.js team for the framework
- All contributors and testers

---

<p align="center">Made with ❤️ by the VocaHire Team</p>
