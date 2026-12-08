"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

export interface ErrorBoundaryProps {
    fallback: (error: Error, reset: () => void) => ReactNode;
    children: ReactNode;
    onError?: (error: Error, info: ErrorInfo) => void;
}

interface State {
    error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        this.props.onError?.(error, info);
    }

    reset = () => this.setState({ error: null });

    render() {
        if (this.state.error) {
            return this.props.fallback(this.state.error, this.reset);
        }
        return this.props.children;
    }
}

export function withErrorBoundary<P extends object>(
    Component: (props: P) => ReactNode,
    fallback: ErrorBoundaryProps["fallback"],
): (props: P) => ReactNode {
    return (props: P) => (
        <ErrorBoundary fallback={fallback}>{Component(props)}</ErrorBoundary>
    );
}