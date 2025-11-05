import { NextResponse } from "next/server";
import { PrismaClient } from "../../../generated/prisma/client";
import { currentUser } from "@clerk/nextjs/server";

const prisma = new PrismaClient();

export async function main() {
    try {
        await prisma.$connect();
    } catch (err) {
        return Error("DB接続に失敗しました。")
    }
}

export const GET = async (req: Request, res: NextResponse) => {
    try {
        await main();
        const posts = await prisma.post.findMany({
            orderBy: {
                date: "desc",
            }
        });
        return NextResponse.json({
            message: "Success", posts
        }, { status: 200 });
    } catch (err) {
        return NextResponse.json({
            message: "Error", err
        }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
}

export const POST = async (req: Request, res: NextResponse) => {
    console.log("POST");
    try {
        // 現在のユーザーを取得
        const user = await currentUser();
        if (!user) {
            return NextResponse.json({
                message: "Unauthorized"
            }, { status: 401 });
        }

        // ユーザーがデータベースに存在することを確認（同期）
        let dbUser = await prisma.user.findUnique({
            where: { clerkId: user.id }
        });

        if (!dbUser) {
            // ユーザーが存在しない場合は作成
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

        const { title, description } = await req.json();
        await main();
        const post = await prisma.post.create({
            data: {
                title,
                description,
                userId: dbUser.id,
            }
        });
        return NextResponse.json({
            message: "Success", post
        }, { status: 201 });
    } catch (err) {
        console.error("Error creating post:", err);
        return NextResponse.json({
            message: "Error", err
        }, { status: 500 });
    } finally {
        await prisma.$disconnect();
    }
}
