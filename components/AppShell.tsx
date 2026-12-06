"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "react-hot-toast";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import IntroPage from "@/components/IntroPage";
import ThemeSwitcher from "@/components/ThemeSwitcher";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/checkout" ||
    pathname.startsWith("/order-success");

  return (
    <AuthProvider>
      <CartProvider>
        <IntroPage />
        <Toaster position="bottom-center" />
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          pauseOnHover
          theme="light"
        />
        {!hideChrome && <Header minimal={pathname === "/checkout"} />}
        <main className="min-w-0 flex-grow">{children}</main>
        {!hideChrome && <Footer />}
        <ThemeSwitcher />
      </CartProvider>
    </AuthProvider>
  );
}
