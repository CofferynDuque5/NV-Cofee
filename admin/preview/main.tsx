import * as React from "react";
import { createRoot } from "react-dom/client";
import "../src/app/globals.css";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { LoginView } from "@/views/login";
import { DashboardView } from "@/views/dashboard";
import { PosView } from "@/views/pos";
import { CashView } from "@/views/cash";
import { ProductsView } from "@/views/products";
import { RecipesView } from "@/views/recipes";
import { InventoryView } from "@/views/inventory";
import { ComingSoonView } from "@/views/coming-soon";
import { EmployeesView } from "@/views/employees";
import { SuppliersView } from "@/views/suppliers";
import { CustomersView } from "@/views/customers";
import { FinanceView } from "@/views/finance";
import { TablesView } from "@/views/tables";
import { KitchenView } from "@/views/kitchen";
import { ALL_ITEMS } from "@/lib/nav";

const ROUTES: Record<string, () => React.ReactNode> = {
  "/dashboard": () => <DashboardView />,
  "/pos": () => <PosView />,
  "/caja": () => <CashView />,
  "/productos": () => <ProductsView />,
  "/recetas": () => <RecipesView />,
  "/inventario": () => <InventoryView />,
  "/empleados": () => <EmployeesView />,
  "/proveedores": () => <SuppliersView />,
  "/clientes": () => <CustomersView />,
  "/finanzas": () => <FinanceView />,
  "/mesas": () => <TablesView />,
  "/cocina": () => <KitchenView />,
};

function App() {
  const path = usePathname();
  if (path === "/login" || path === "/") return <LoginView />;
  const view = ROUTES[path];
  const slug = path.slice(1);
  return (
    <AppShell key={path}>
      {view ? view() : ALL_ITEMS.some((i) => i.slug === slug) ? <ComingSoonView slug={slug} /> : <ComingSoonView slug="configuracion" />}
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
