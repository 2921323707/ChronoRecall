import React from "react";
import ReactDOM from "react-dom/client";
import { HistoryWorkspaceApp } from "@/components/workspace/HistoryWorkspaceApp";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HistoryWorkspaceApp layoutMode="sidepanel" />
  </React.StrictMode>
);
