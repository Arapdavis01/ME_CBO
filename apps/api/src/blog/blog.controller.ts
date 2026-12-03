import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ApiCookieAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Request } from "express";
import { BlogService } from "./blog.service";
import { NewsletterService } from "./newsletter.service";
import { Public } from "../auth/decorators/public.decorator";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AccessClaims } from "../auth/token.service";

/** Reads the raw bytes of an upload (the browser sends the photo itself as the body). */
function readBody(req: Request, max: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > max) {
        reject(new BadRequestException("The photo is too big (max 5 MB)"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", () => reject(new BadRequestException("Upload failed")));
  });
}

@ApiTags("blog")
@Controller()
export class BlogController {
  constructor(
    private readonly blog: BlogService,
    private readonly newsletter: NewsletterService,
  ) {}

  /* ── public (website) ── */

  @Public()
  @Get("public/blog")
  list(@Query() q: { q?: string; category?: string; tag?: string; lang?: string; page?: string }) {
    return this.blog.publicList(q);
  }

  @Public()
  @Get("public/blog/:slug")
  one(@Param("slug") slug: string) {
    return this.blog.publicGet(slug);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post("public/newsletter/subscribe")
  @HttpCode(200)
  subscribe(@Body() body: { email?: string; name?: string }) {
    return this.newsletter.subscribe(body?.email, body?.name);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("public/newsletter/unsubscribe")
  @HttpCode(200)
  unsubscribe(@Body() body: { token?: string }) {
    return this.newsletter.unsubscribe(body?.token);
  }

  /* ── dashboard (needs the "blog:write" permission) ── */

  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Get("admin/blog")
  adminList() {
    return this.blog.adminList();
  }

  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Get("admin/blog/:id")
  adminGet(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.blog.adminGet(id);
  }

  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Post("admin/blog")
  create(@Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.blog.create(body, { id: me.sub });
  }

  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Patch("admin/blog/:id")
  update(@Param("id", new ParseUUIDPipe()) id: string, @Body() body: unknown, @CurrentUser() me: AccessClaims) {
    return this.blog.update(id, body, { id: me.sub });
  }

  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Delete("admin/blog/:id")
  @HttpCode(200)
  remove(@Param("id", new ParseUUIDPipe()) id: string, @CurrentUser() me: AccessClaims) {
    return this.blog.remove(id, { id: me.sub });
  }

  /** POST the photo itself with its own Content-Type (image/jpeg, image/png or image/webp). */
  @ApiCookieAuth("me_access")
  @RequirePermissions("blog:write")
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post("admin/blog-upload")
  @HttpCode(200)
  async upload(@Req() req: Request, @Query("name") name?: string) {
    const mime = String(req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
    const buffer = await readBody(req, 5 * 1024 * 1024);
    return this.blog.upload(buffer, mime, (name ?? "photo").slice(0, 80));
  }
}
