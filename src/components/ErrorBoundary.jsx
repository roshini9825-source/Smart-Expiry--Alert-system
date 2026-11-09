import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Application error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fatal">
        <h1>Something went wrong</h1>
        <p>The application hit an unexpected error. Your saved products are safe in your browser.</p>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload application
        </button>
      </div>
    );
  }
}

