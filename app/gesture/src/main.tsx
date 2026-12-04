import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";
import { mkdir, exists, BaseDirectory } from "@tauri-apps/plugin-fs";
async function setup() {
  let receive_folder_exists = await exists("GestureSend", {
    baseDir: BaseDirectory.Download,
  });
  if (!receive_folder_exists) {
    await mkdir("GestureSend", {
      baseDir: BaseDirectory.Download,
    });
  }
}
setup()
  .then(() => {
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  })
  .catch((err) => {
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <React.StrictMode>
        <h1>An Error Occurred While Setting Up:</h1>
        <p>{JSON.stringify(err)}</p>
      </React.StrictMode>,
    );
  });
