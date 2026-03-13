import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n"; // <--- INYECCIÓN DEL MOTOR BILINGÜE GLOBAL


createRoot(document.getElementById("root")!).render(<App />);
