import { createBrowserRouter } from "react-router";
import { CustomerApp } from "./App";
import { AdminPanel } from "./components/AdminPanel";

export const router = createBrowserRouter([
  { path: "/staff/:section?", Component: AdminPanel },
  { path: "*", Component: CustomerApp },
]);
