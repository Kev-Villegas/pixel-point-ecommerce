import { Suspense } from "react";
import OrdersTable from "@/app/orders/_components/OrdersTable";
import { OrdersHeader } from "@/app/orders/_components/OrdersHeader";
import OrdersTableSkeleton from "@/app/orders/_components/OrdersTableSkeleton";
import LoginRequired from "@/app/_components/auth/LoginRequired";

const OrdersPage = () => {
  return (
    <LoginRequired
      title="Iniciá sesión para ver tus pedidos"
      description="Seguí el estado de tus compras desde tu cuenta."
    >
      <div className="min-h-screen bg-gray-50 p-8 dark:bg-gray-950">
        <OrdersHeader />
        <div className="mt-8">
          <Suspense fallback={<OrdersTableSkeleton />}>
            <OrdersTable />
          </Suspense>
        </div>
      </div>
    </LoginRequired>
  );
};

export default OrdersPage;
