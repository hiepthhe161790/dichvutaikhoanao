import type { Metadata } from "next";
import { APP_NAME } from "@/constants/app";

export const authMetadata: Metadata = {
  title: `Tài khoản - ${APP_NAME}`,
  description: `Đăng nhập hoặc đăng ký tài khoản tại ${APP_NAME}`,
};
