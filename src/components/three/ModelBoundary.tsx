import { Component, type ReactNode } from 'react'

interface Props {
  /** Shown in place of the model if it fails to load (missing file, bad glTF). */
  fallback?: ReactNode
  /** For the console message. */
  label: string
  children: ReactNode
}

/** A missing or broken model file must never take down the whole scene. */
export class ModelBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.warn(`[${this.props.label}] model failed to load — using fallback.`, error)
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children
  }
}
