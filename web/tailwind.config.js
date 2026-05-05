/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        priority: {
          high: "#ef4444",
          medium: "#f59e0b",
          low: "#10b981",
        },
        status: {
          waiting: "#94a3b8",
          in_progress: "#3b82f6",
          in_review: "#a855f7",
          done: "#10b981",
        },
      },
    },
  },
  plugins: [],
};
