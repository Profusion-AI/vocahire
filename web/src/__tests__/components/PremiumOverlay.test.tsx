import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import PremiumOverlay from '@/components/feedback/PremiumOverlay';

describe('PremiumOverlay Component', () => {
  // Sample content to be wrapped by the overlay
  const SampleContent = () => (
    <div data-testid="sample-content">
      <h2>Sample Premium Content</h2>
      <p>This is premium content that may be blurred.</p>
    </div>
  );

  const defaultProps = {
    title: 'Premium Feature',
    description: 'Upgrade to access this premium feature',
    isVisible: true,
    children: <SampleContent />
  };

  test('renders children normally when overlay is not visible', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={false}
      />
    );
    
    // Check that the sample content is rendered
    const content = screen.getByTestId('sample-content');
    expect(content).toBeInTheDocument();
    
    // Verify the premium overlay is not rendered
    expect(screen.queryByTestId('premium-overlay')).not.toBeInTheDocument();
    
    // Check that the text content is visible
    expect(screen.getByText('Sample Premium Content')).toBeInTheDocument();
    expect(screen.getByText('This is premium content that may be blurred.')).toBeInTheDocument();
  });

  test('applies blur effect and shows overlay when visible', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={true}
      />
    );
    
    // Check that the premium overlay container is rendered
    const overlayContainer = screen.getByTestId('premium-overlay');
    expect(overlayContainer).toBeInTheDocument();
    
    // Check that the content is blurred
    const blurredContent = screen.getByTestId('premium-content');
    expect(blurredContent).toHaveClass('filter');
    expect(blurredContent).toHaveClass('blur-sm');
    
    // The original content should still be in the DOM
    expect(screen.getByText('Sample Premium Content')).toBeInTheDocument();
    expect(screen.getByText('This is premium content that may be blurred.')).toBeInTheDocument();
  });

  test('displays correct title and description in overlay', () => {
    const customTitle = 'Custom Premium Feature';
    const customDescription = 'This is a custom description for the premium feature';
    
    render(
      <PremiumOverlay
        {...defaultProps}
        title={customTitle}
        description={customDescription}
        isVisible={true}
      />
    );
    
    // Check that the custom title and description are rendered
    expect(screen.getByText(customTitle)).toBeInTheDocument();
    expect(screen.getByText(customDescription)).toBeInTheDocument();
  });

  test('renders upgrade button in overlay', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={true}
      />
    );
    
    // Check that the upgrade button is rendered
    const upgradeButton = screen.getByRole('button', { name: /upgrade now/i });
    expect(upgradeButton).toBeInTheDocument();
    expect(upgradeButton).toHaveClass('upgrade-button');
    expect(upgradeButton).toHaveClass('bg-primary-600');
  });

  test('applies correct styling to overlay elements', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={true}
      />
    );
    
    // Check overlay container styling
    const overlayContainer = screen.getByTestId('premium-overlay');
    expect(overlayContainer).toHaveClass('premium-feature-container');
    expect(overlayContainer).toHaveClass('relative');
    expect(overlayContainer).toHaveClass('overflow-hidden');
    expect(overlayContainer).toHaveClass('rounded-lg');
    
    // Check the actual overlay styling
    const overlay = overlayContainer.querySelector('.premium-overlay');
    expect(overlay).toHaveClass('absolute');
    expect(overlay).toHaveClass('inset-0');
    expect(overlay).toHaveClass('bg-white');
    expect(overlay).toHaveClass('bg-opacity-50');
    
    // Check icon is present
    const icon = overlay?.querySelector('svg');
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass('text-primary-600');
  });

  test('includes animation styles', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={true}
      />
    );
    
    // Check that the style tag with animations is included
    const styleTag = document.querySelector('style');
    expect(styleTag?.textContent).toContain('@keyframes upgrade-emphasis');
    expect(styleTag?.textContent).toContain('@keyframes background-position');
    expect(styleTag?.textContent).toContain('.upgrade-button');
    expect(styleTag?.textContent).toContain('animation:');
  });

  test('applies transition styles for smooth animations', () => {
    render(
      <PremiumOverlay
        {...defaultProps}
        isVisible={true}
      />
    );
    
    // Check transition styles on blurred content
    const blurredContent = screen.getByTestId('premium-content');
    expect(blurredContent).toHaveClass('transition-all');
    expect(blurredContent).toHaveClass('duration-400');
    expect(blurredContent).toHaveClass('ease-out');
    
    // Check transition styles on overlay
    const overlay = screen.getByTestId('premium-overlay').querySelector('.premium-overlay');
    expect(overlay).toHaveClass('transition-opacity');
    expect(overlay).toHaveClass('duration-400');
    expect(overlay).toHaveClass('ease-out');
  });
});