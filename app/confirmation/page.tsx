import { Suspense } from 'react'
import { ConfirmationContent } from './confirmation-content'

export default function ConfirmationPage() {
  return (
    <Suspense>
      <ConfirmationContent />
    </Suspense>
  )
}
