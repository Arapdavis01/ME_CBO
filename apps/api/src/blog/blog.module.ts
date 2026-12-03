import { Module } from "@nestjs/common";
import { BlogController } from "./blog.controller";
import { BlogService } from "./blog.service";
import { NewsletterService } from "./newsletter.service";

@Module({
  controllers: [BlogController],
  providers: [BlogService, NewsletterService],
})
export class BlogModule {}
