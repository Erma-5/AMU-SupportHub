import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ArticleStatus } from '../common/enums';

export interface CreateArticleDto {
  title: string;
  content: string;
  categoryId?: string;
}

@Injectable()
export class KnowledgeService {
  constructor(private prisma: PrismaService) {}

  create(dto: CreateArticleDto, authorId: string) {
    return this.prisma.knowledgeArticle.create({
      data: { ...dto, authorId, status: ArticleStatus.DRAFT },
    });
  }

  search(query?: string, categoryId?: string) {
    return this.prisma.knowledgeArticle.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        ...(categoryId && { categoryId }),
        ...(query && {
          OR: [
            { title: { contains: query } },
            { content: { contains: query } },
          ],
        }),
      },
      orderBy: { publishedAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const article = await this.prisma.knowledgeArticle.findUnique({ where: { id } });
    if (!article) throw new NotFoundException('Article not found');
    return article;
  }

  async publish(id: string) {
    return this.prisma.knowledgeArticle.update({
      where: { id },
      data: { status: ArticleStatus.PUBLISHED, publishedAt: new Date() },
    });
  }

  async archive(id: string) {
    return this.prisma.knowledgeArticle.update({
      where: { id },
      data: { status: ArticleStatus.ARCHIVED },
    });
  }

  /** Suggest articles based on request category — shown during request creation. */
  async suggest(categoryId: string, keywords: string[]) {
    const keywordFilter = keywords.slice(0, 5).map((k) => ({
      OR: [
        { title: { contains: k, mode: 'insensitive' as const } },
        { content: { contains: k, mode: 'insensitive' as const } },
      ],
    }));

    return this.prisma.knowledgeArticle.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        OR: [
          { categoryId },
          ...(keywordFilter.length > 0 ? [{ AND: keywordFilter }] : []),
        ],
      },
      take: 5,
      select: { id: true, title: true, categoryId: true },
    });
  }
}
