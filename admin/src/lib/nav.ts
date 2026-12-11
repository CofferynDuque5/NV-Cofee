import type { RoleId } from "./types";

export type IconName =
  | "LayoutDashboard" | "ShoppingCart" | "ClipboardList" | "ChefHat" | "Armchair"
  | "Coffee" | "Calculator" | "Boxes" | "Truck" | "Users" | "IdCard" | "Wallet"
  | "Megaphone" | "Globe" | "Bike" | "BarChart3" | "Sparkles"
  | "Store" | "SprayCan" | "Bell" | "ShieldCheck" | "Settings" | "Banknote";

export interface NavItem {
  slug: string;
  label: string;
  icon: IconName;
  phase: 1 | 2 | 3 | 4 | 5;
  roles: RoleId[] | "all";
  summary: string;
  features?: string[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

const ADMIN: RoleId[] = ["superadmin", "propietario", "gerente"];

export const NAV: NavGroup[] = [
  {
    title: "General",
    items: [
      { slug: "dashboard", label: "Dashboard", icon: "LayoutDashboard", phase: 1, roles: ADMIN, summary: "Resumen del día" },
      { slug: "pos", label: "Punto de venta", icon: "ShoppingCart", phase: 1, roles: [...ADMIN, "cajero"], summary: "Ventas en mostrador" },
      { slug: "caja", label: "Caja", icon: "Banknote", phase: 1, roles: [...ADMIN, "cajero"], summary: "Apertura, arqueo y cierre" },
      {
        slug: "pedidos", label: "Pedidos", icon: "ClipboardList", phase: 3, roles: [...ADMIN, "cajero", "barista"],
        summary: "Seguimiento de pedidos en local, para llevar y delivery.",
        features: ["Estados del pedido en tiempo real", "Prioridades y notas especiales", "Tiempos de preparación", "Comunicación caja ↔ barra ↔ cocina"],
      },
      {
        slug: "cocina", label: "Cocina y baristas", icon: "ChefHat", phase: 2, roles: [...ADMIN, "barista"],
        summary: "Pantalla de pedidos (KDS) para barra y cocina.",
        features: ["Columnas Pendiente · Preparando · Listo", "Notificaciones sonoras", "Asignación de pedidos por barista", "Tiempos por preparación"],
      },
      {
        slug: "mesas", label: "Mesas y reservas", icon: "Armchair", phase: 2, roles: [...ADMIN, "cajero"],
        summary: "Plano del salón, reservas y QR por mesa.",
        features: ["Plano interactivo con estados", "Reservas online y manuales", "División, unión y traslado de cuentas", "QR para menú y pedidos"],
      },
    ],
  },
  {
    title: "Administración",
    items: [
      { slug: "productos", label: "Productos y menú", icon: "Coffee", phase: 1, roles: [...ADMIN, "almacenista"], summary: "Catálogo, precios y variantes" },
      { slug: "recetas", label: "Recetas y costos", icon: "Calculator", phase: 1, roles: [...ADMIN, "barista"], summary: "Fichas técnicas y márgenes" },
      { slug: "inventario", label: "Inventario", icon: "Boxes", phase: 1, roles: [...ADMIN, "almacenista"], summary: "Stock, kardex y mermas" },
      {
        slug: "proveedores", label: "Proveedores y compras", icon: "Truck", phase: 2, roles: [...ADMIN, "almacenista"],
        summary: "Proveedores, órdenes de compra y cuentas por pagar.",
        features: ["Órdenes de compra y cotizaciones", "Comparación de precios", "Recepción de mercancía (actualiza el inventario)", "Facturas y cuentas por pagar"],
      },
      {
        slug: "clientes", label: "Clientes", icon: "Users", phase: 2, roles: [...ADMIN, "cajero"],
        summary: "CRM, fidelización y programa de puntos.",
        features: ["Historial y preferencias de consumo", "Puntos, niveles y tarjetas digitales", "Cumpleaños y cupones personalizados", "Encuestas y reclamos", "Consentimiento de comunicaciones"],
      },
      {
        slug: "empleados", label: "Empleados", icon: "IdCard", phase: 2, roles: ADMIN,
        summary: "Turnos, asistencia, sueldos y rendimiento.",
        features: ["Roles y permisos", "Horarios y control de asistencia", "Propinas, comisiones y horas extra", "Ventas por cajero y tiempos por barista"],
      },
      {
        slug: "finanzas", label: "Finanzas", icon: "Wallet", phase: 2, roles: ADMIN,
        summary: "Ingresos, gastos, flujo de caja y estado de resultados.",
        features: ["Gastos fijos y variables", "Flujo de caja y presupuestos", "Estado de resultados y punto de equilibrio", "Exportación a Excel y PDF", "Facturación electrónica SUNAT"],
      },
    ],
  },
  {
    title: "Crecimiento",
    items: [
      {
        slug: "marketing", label: "Marketing y publicidad", icon: "Megaphone", phase: 3, roles: ADMIN,
        summary: "Promociones, cupones y campañas.",
        features: ["2x1, happy hour y combos", "Campañas por correo y WhatsApp", "Generador de QR y flyers", "Calendario y medición de ROI"],
      },
      {
        slug: "web", label: "Página web", icon: "Globe", phase: 3, roles: ADMIN,
        summary: "Editar la web de NV Coffe sin tocar código.",
        features: ["Banners, menú digital y destacados", "Horarios, contacto y sucursales", "SEO y vista previa por dispositivo"],
      },
      {
        slug: "delivery", label: "Delivery", icon: "Bike", phase: 3, roles: ADMIN,
        summary: "Pedidos online, zonas de cobertura y repartidores.",
        features: ["Carrito y direcciones", "Zonas y tarifas de envío", "Asignación y seguimiento de repartidores"],
      },
      {
        slug: "reportes", label: "Reportes", icon: "BarChart3", phase: 3, roles: ADMIN,
        summary: "Reportes con filtros, comparaciones y exportación.",
        features: ["Ventas por día, semana, mes y año", "Horas de mayor demanda", "Rentabilidad por producto y categoría", "Rotación y pérdidas de inventario"],
      },
      {
        slug: "ia", label: "Inteligencia artificial", icon: "Sparkles", phase: 4, roles: ADMIN,
        summary: "Predicciones y asistente del negocio.",
        features: ["Predicción de ventas e inventario", "Asistente en lenguaje natural", "Recomendación de precios y combos", "Detección de anomalías"],
      },
    ],
  },
  {
    title: "Sistema",
    items: [
      {
        slug: "sucursales", label: "Sucursales", icon: "Store", phase: 4, roles: ADMIN,
        summary: "Varias sedes con inventario y precios propios.",
        features: ["Inventario por local y transferencias", "Precios y horarios por sucursal", "Reportes consolidados"],
      },
      {
        slug: "limpieza", label: "Limpieza y mantenimiento", icon: "SprayCan", phase: 3, roles: [...ADMIN, "barista"],
        summary: "Checklists, temperaturas y mantenimiento de equipos.",
        features: ["Cronograma de limpieza", "Registro de temperaturas", "Mantenimiento de máquinas y molinos", "Checklists de apertura y cierre"],
      },
      {
        slug: "notificaciones", label: "Notificaciones", icon: "Bell", phase: 3, roles: "all",
        summary: "Alertas de stock, caja y pedidos.",
        features: ["Centro de alertas", "Preferencias por rol", "Avisos por correo o WhatsApp"],
      },
      {
        slug: "seguridad", label: "Seguridad y auditoría", icon: "ShieldCheck", phase: 5, roles: ["superadmin", "propietario"],
        summary: "2FA, sesiones activas y registro de auditoría.",
        features: ["Autenticación de dos factores", "Sesiones activas", "Registro de auditoría", "Copias de seguridad"],
      },
      {
        slug: "configuracion", label: "Configuración", icon: "Settings", phase: 3, roles: ["superadmin", "propietario"],
        summary: "Datos del negocio, impuestos, impresoras y usuarios.",
        features: ["Datos del negocio y RUC", "Series de boletas y facturas", "Impresoras de tickets", "Usuarios y roles"],
      },
    ],
  },
];

/** Última fase construida: los módulos de fases posteriores muestran «Próximamente». */
export const BUILT_PHASE = 2;
export const isBuilt = (item: NavItem) => item.phase <= BUILT_PHASE;

export const ALL_ITEMS = NAV.flatMap((g) => g.items);

export const canAccess = (item: NavItem, role: RoleId) =>
  role === "superadmin" || item.roles === "all" || item.roles.includes(role);

export const ROLE_LABEL: Record<RoleId, string> = {
  superadmin: "Superadministrador",
  propietario: "Propietario",
  gerente: "Gerente",
  cajero: "Cajero",
  barista: "Barista",
  almacenista: "Almacenista",
};

export const homeFor = (role: RoleId) => {
  const first = ALL_ITEMS.find((i) => isBuilt(i) && canAccess(i, role));
  return `/${first?.slug ?? "dashboard"}`;
};
