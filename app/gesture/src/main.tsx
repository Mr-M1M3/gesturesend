import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";
import { mkdir, exists, BaseDirectory } from "@tauri-apps/plugin-fs";
import {
  announce_and_discover,
  get_discovered_devices,
  setup_mock_sending_server,
  start_sharing,
} from "./utils/localsend";
import { generateAlias } from "./utils/genearte_alias";
async function setup() {
  let receive_folder_exists = await exists("GestureSend", {
    baseDir: BaseDirectory.Download,
  });
  if (!receive_folder_exists) {
    await mkdir("GestureSend", {
      baseDir: BaseDirectory.Download,
    });
  }
  let announced = false;

  // survives hmr
  if (!announced) {
    await announce_and_discover(generateAlias(), "model");
    await setup_mock_sending_server(generateAlias(), "model");
    announced = true;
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
    console.error(err);
    ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
      <React.StrictMode>
        <h1>An Error Occurred While Setting Up:</h1>
        <p>{JSON.stringify(err)}</p>
      </React.StrictMode>,
    );
  });
