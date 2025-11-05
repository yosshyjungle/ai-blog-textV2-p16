import { NextRequest, NextResponse } from 'next/server'
import { currentUser } from '@clerk/nextjs/server'
import { PrismaClient } from "../../../../generated/prisma/client";

const prisma = new PrismaClient()

export async function POST(req: NextRequest) {
    try {
        // Clerkから現在のユーザー情報を取得
        const user = await currentUser()

        if (!user) {
            return NextResponse.json(
                { error: 'Unauthorized' },
                { status: 401 }
            )
        }

        // プライマリメールアドレスを取得
        const primaryEmail = user.emailAddresses.find(
            email => email.id === user.primaryEmailAddressId
        ) || user.emailAddresses[0]

        if (!primaryEmail) {
            return NextResponse.json(
                { error: 'No email address found' },
                { status: 400 }
            )
        }

        // ユーザーをデータベースに追加または更新
        const dbUser = await prisma.user.upsert({
            where: { clerkId: user.id },
            update: {
                email: primaryEmail.emailAddress,
                firstName: user.firstName || null,
                lastName: user.lastName || null,
                imageUrl: user.imageUrl || null,
            },
            create: {
                clerkId: user.id,
                id: user.id,
                email: primaryEmail.emailAddress,
                firstName: user.firstName || null,
                lastName: user.lastName || null,
                imageUrl: user.imageUrl || null,
            },
        })

        return NextResponse.json({
            success: true,
            user: dbUser,
            message: `User ${dbUser.email} synced to database`
        }, { status: 200 })
    } catch (error) {
        console.error('Error syncing user:', error)
        return NextResponse.json(
            { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        )
    }
}

