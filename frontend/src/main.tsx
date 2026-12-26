import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { AuthProvider } from "./store/AuthContext";
import { ToastProvider } from "./store/ToastContext";
import { initTelegram } from "./lib/telegram";
import "./index.css";
import "./optics.css";

initTelegram();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      {/* Уважаем системное «уменьшение движения»: анимации гаснут,
          но интерфейс остаётся полностью рабочим. */}
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </BrowserRouter>
  </React.StrictMode>,
);
