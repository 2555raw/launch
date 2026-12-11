import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/rune.css";
import "./styles/extras.css";
import "./styles/kite.css";
import Home from "./pages/Home";
import Sprite from "./layout/Sprite";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Home />
    <Sprite />
  </StrictMode>,
);
