import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { reportCrash } from '@/src/services/crashReporter';

/**
 * Notice Board Screen-Level Error Boundary
 * Prevents errors inside specific notice screens from crashing the entire mobile app shell.
 */
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[NoticeBoard ErrorBoundary] Caught error:', error, errorInfo);
    reportCrash(error, { screen: 'noticeBoard', source: 'section', fatal: false });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <View accessibilityRole="alert" className="flex-1 items-center justify-center bg-background px-6 py-12">
          <Text className="mb-2 text-center text-lg font-bold tracking-tight text-foreground">Something went wrong</Text>
          <Text className="mb-6 max-w-xs text-center text-xs font-medium leading-snug text-muted-foreground">
            {this.state.error?.message || 'An unexpected error occurred in this screen.'}
          </Text>
          <Button onPress={this.handleReset}>Try Again</Button>
        </View>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
