import { createBrowserRouter } from "react-router";
import { CustomerApp } from "./App";
import { AdminPanel } from "./components/AdminPanel";
import { PortalGateway } from "./components/PortalGateway";
import {
  CustomerPortal,
  DeveloperPortal,
  EmployeePortal,
  SuperAdminPortal,
} from "./components/RolePortals";

export const router = createBrowserRouter([
  { path: "/", Component: PortalGateway },
  { path: "/owner", Component: CustomerApp },
  { path: "/customer", Component: CustomerPortal },
  { path: "/employee", Component: EmployeePortal },
  { path: "/staff/:section?", Component: AdminPanel },
  { path: "/super-admin", Component: SuperAdminPortal },
  { path: "/developer", Component: DeveloperPortal },
  { path: "*", Component: PortalGateway },
]);
