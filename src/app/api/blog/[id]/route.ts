import { NextResponse } from "next/server";
import { PrismaClient } from "../../../../generated/prisma/client";
import { currentUser } from "@clerk/nextjs/server";

const prisma = new PrismaClient();

import { main } from "../route";

export const GET = async (
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) => {
    try {
        const { id } = await params;
        const postId = parseInt(id);
        if (isNaN(postId)) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }
        await main();
        const post = await prisma.post.findFirst({ where: { id: postId } });
        if (!post) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }
        return NextResponse.json({
            message: "Success", post
        }, { status: 200 });
    } catch (err) {
        return NextResponse.json({
            message: "Error", err
        }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
}

export const PUT = async (
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) => {
    try {
        // 現在のユーザーを取得
        const user = await currentUser();
        if (!user) {
            return NextResponse.json({
                message: "Unauthorized"
            }, { status: 401 });
        }

        const { id } = await params;
        const postId = parseInt(id);
        if (isNaN(postId)) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }
        await main();

        // 投稿を取得して所有者を確認
        const post = await prisma.post.findUnique({
            where: { id: postId }
        });

        if (!post) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }

        // 所有者チェック（userIdがnullの場合は既存の投稿なので許可）
        if (post.userId && post.userId !== user.id) {
            return NextResponse.json({
                message: "Forbidden: You can only edit your own posts"
            }, { status: 403 });
        }

        // userIdがnullの場合は、ユーザーをデータベースに同期
        let targetUserId = post.userId;
        if (!targetUserId) {
            let dbUser = await prisma.user.findUnique({
                where: { clerkId: user.id }
            });

            if (!dbUser) {
                const primaryEmail = user.emailAddresses.find(
                    email => email.id === user.primaryEmailAddressId
                ) || user.emailAddresses[0];

                if (!primaryEmail) {
                    return NextResponse.json({
                        message: "User email not found"
                    }, { status: 400 });
                }

                dbUser = await prisma.user.create({
                    data: {
                        clerkId: user.id,
                        id: user.id,
                        email: primaryEmail.emailAddress,
                        firstName: user.firstName || null,
                        lastName: user.lastName || null,
                        imageUrl: user.imageUrl || null,
                    }
                });
            }
            targetUserId = dbUser.id;
        }

        const { title, description } = await req.json();
        const updatedPost = await prisma.post.update({
            where: { id: postId },
            data: {
                title,
                description,
                userId: targetUserId
            }
        });
        return NextResponse.json({
            message: "Success", post: updatedPost
        }, { status: 200 });
    } catch (err) {
        console.error("Error updating post:", err);
        return NextResponse.json({
            message: "Error", err
        }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
};

export const DELETE = async (
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) => {
    try {
        // 現在のユーザーを取得
        const user = await currentUser();
        if (!user) {
            return NextResponse.json({
                message: "Unauthorized"
            }, { status: 401 });
        }

        const { id } = await params;
        const postId = parseInt(id);
        if (isNaN(postId)) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }
        await main();

        // 投稿を取得して所有者を確認
        const post = await prisma.post.findUnique({
            where: { id: postId }
        });

        if (!post) {
            return NextResponse.json({
                message: "Not Found",
            }, { status: 404 });
        }

        // 所有者チェック（userIdがnullの場合は既存の投稿なので許可）
        if (post.userId && post.userId !== user.id) {
            return NextResponse.json({
                message: "Forbidden: You can only delete your own posts"
            }, { status: 403 });
        }

        const deletedPost = await prisma.post.delete({ where: { id: postId } });
        return NextResponse.json({
            message: "Success", post: deletedPost
        }, { status: 200 });
    } catch (err) {
        console.error("Error deleting post:", err);
        return NextResponse.json({
            message: "Error", err
        }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
};