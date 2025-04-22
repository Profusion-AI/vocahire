import "next-auth"
<<<<<<< HEAD
import { JWT } from "next-auth/jwt"
=======
import "next-auth/jwt"
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

declare module "next-auth" {
  /**
   * Extend the built-in session types
   */
  interface Session {
    user: {
      id: string
      name?: string | null
      email?: string | null
      image?: string | null
      role: string
    }
  }

  /**
   * Extend the built-in user types
   */
  interface User {
    id: string
    name?: string | null
    email?: string | null
    image?: string | null
    role: string
  }
}

declare module "next-auth/jwt" {
  /**
   * Extend the built-in JWT types
   */
  interface JWT {
    id: string
    role: string
    iat?: number
    exp?: number
    accessToken?: string
  }
}