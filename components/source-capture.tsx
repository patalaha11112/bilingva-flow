'use client'

import { useEffect } from 'react'
import { captureSignupSource } from '@/lib/signup-source'

/** Keeps where the visitor came from (ad, social post, friend's link) for the admin panel */
export function SourceCapture() {
  useEffect(() => captureSignupSource(), [])
  return null
}
