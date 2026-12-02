import { z } from "zod";

export const postSchema = z.object({
  content: z.string().trim().min(1, "内容不能为空").max(2000, "内容最多 2000 字"),
  mediaUrl: z.string()
    .max(500)
    .refine((value) => value.startsWith("/uploads/") || value.startsWith("/images/"), "媒体链接必须指向本地媒体文件")
    .nullable()
    .optional(),
  mediaType: z.enum(["image", "video"]).nullable().optional(),
  status: z.enum(["published", "draft"]).optional(),
}).refine((value) => Boolean(value.mediaUrl) === Boolean(value.mediaType), {
  message: "媒体链接和类型必须同时提供或同时留空",
});
