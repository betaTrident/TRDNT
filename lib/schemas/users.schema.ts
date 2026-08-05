import { z } from 'zod'

const assignableRoleSchema = z.enum(['admin', 'staff'])

export const inviteUserSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  role: assignableRoleSchema,
  temporary_password: z
    .string()
    .min(8, 'Temporary password must be at least 8 characters')
    .optional()
    .or(z.literal('')),
})

export const changeRoleSchema = z.object({
  role: assignableRoleSchema,
})

export const resetPasswordSchema = z
  .object({
    mode: z.enum(['password', 'email']),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.mode !== 'password') {
      return
    }

    if (!data.password || data.password.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Password must be at least 8 characters',
        path: ['password'],
      })
    }

    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Passwords do not match',
        path: ['confirmPassword'],
      })
    }
  })

export const inviteUserApiSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  role: assignableRoleSchema,
  first_name: z.string().max(100).optional(),
  last_name: z.string().max(100).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
  temporary_password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .optional(),
})

export const updateUserSchema = z
  .object({
    role: assignableRoleSchema.optional(),
    first_name: z.string().max(100).optional(),
    last_name: z.string().max(100).optional(),
    is_active: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.role !== undefined ||
      data.first_name !== undefined ||
      data.last_name !== undefined ||
      data.is_active !== undefined,
    { message: 'At least one field is required' }
  )

export const resetPasswordAdminSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .optional(),
    send_invite: z.literal(true).optional(),
    send_reset_email: z.literal(true).optional(),
  })
  .refine(
    (data) =>
      data.password !== undefined ||
      data.send_invite === true ||
      data.send_reset_email === true,
    { message: 'Provide password or send_reset_email / send_invite' }
  )
  .refine(
    (data) => {
      const modes = [
        data.password !== undefined,
        data.send_invite === true,
        data.send_reset_email === true,
      ].filter(Boolean).length

      return modes === 1
    },
    { message: 'Provide exactly one reset method' }
  )

export type InviteUserFormValues = z.infer<typeof inviteUserSchema>
export type ChangeRoleFormValues = z.infer<typeof changeRoleSchema>
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>
export type InviteUserApiInput = z.infer<typeof inviteUserApiSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ResetPasswordAdminInput = z.infer<typeof resetPasswordAdminSchema>
