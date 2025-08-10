import { LicenseRevocation, LicenseRevocationConfig } from '../components/license-revocation';

/**
 * Example usage of the License Revocation interface
 */

// Configuration for the license revocation component
const config: LicenseRevocationConfig = {
  apiBaseUrl: 'http://localhost:3000',
  pageSize: 20,
  onRevocationComplete: (result) => {
    console.log('Revocation completed:', result);
    
    // Show notification or update other parts of the application
    if (result.revokedCount > 0) {
      showNotification(`Successfully revoked ${result.revokedCount} licenses`, 'success');
    }
    
    if (result.failedCount > 0) {
      showNotification(`Failed to revoke ${result.failedCount} licenses`, 'warning');
    }
  },
  onError: (error) => {
    console.error('License revocation error:', error);
    showNotification(error.message, 'error');
  }
};

// Initialize the license revocation component
const licenseRevocation = new LicenseRevocation(config);

// Function to render the component in a container
export function initializeLicenseRevocation(containerId: string): void {
  const container = document.getElementById(containerId);
  
  if (!container) {
    console.error(`Container with ID '${containerId}' not found`);
    return;
  }

  // Add CSS styles
  addLicenseRevocationStyles();
  
  // Render the component
  licenseRevocation.render(container);
}

// Function to add CSS styles to the page
function addLicenseRevocationStyles(): void {
  const existingStyles = document.getElementById('license-revocation-styles');
  if (existingStyles) {
    return; // Styles already added
  }

  const link = document.createElement('link');
  link.id = 'license-revocation-styles';
  link.rel = 'stylesheet';
  link.href = '/dashboard/styles/license-revocation.css';
  document.head.appendChild(link);
}

// Utility function to show notifications
function showNotification(message: string, type: 'success' | 'warning' | 'error'): void {
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.innerHTML = `
    <div class="notification-content">
      <span class="notification-icon">
        ${type === 'success' ? '✓' : type === 'warning' ? '⚠' : '✗'}
      </span>
      <span class="notification-message">${message}</span>
      <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
    </div>
  `;

  // Add notification styles if not present
  if (!document.getElementById('notification-styles')) {
    const styles = document.createElement('style');
    styles.id = 'notification-styles';
    styles.textContent = `
      .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        border-radius: 4px;
        padding: 1rem;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
        z-index: 10000;
        max-width: 400px;
        animation: slideIn 0.3s ease-out;
      }

      .notification-success {
        background: #d4edda;
        border: 1px solid #c3e6cb;
        color: #155724;
      }

      .notification-warning {
        background: #fff3cd;
        border: 1px solid #ffeaa7;
        color: #856404;
      }

      .notification-error {
        background: #f8d7da;
        border: 1px solid #f5c6cb;
        color: #721c24;
      }

      .notification-content {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .notification-message {
        flex: 1;
        font-size: 0.9rem;
      }

      .notification-close {
        background: none;
        border: none;
        font-size: 1.2rem;
        cursor: pointer;
        padding: 0;
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 2px;
      }

      .notification-close:hover {
        background: rgba(0, 0, 0, 0.1);
      }

      @keyframes slideIn {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `;
    document.head.appendChild(styles);
  }

  document.body.appendChild(notification);

  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (notification.parentElement) {
      notification.remove();
    }
  }, 5000);
}

// Function to clean up the component
export function destroyLicenseRevocation(): void {
  licenseRevocation.destroy();
}

// Example HTML structure that should be present in the page
export const exampleHTML = `
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>License Revocation Dashboard</title>
</head>
<body>
    <div class="dashboard-container">
        <header class="dashboard-header">
            <h1>Content Licensing System Dashboard</h1>
            <nav class="dashboard-nav">
                <a href="#activation-codes">Activation Codes</a>
                <a href="#license-revocation" class="active">License Revocation</a>
                <a href="#monitoring">Monitoring</a>
            </nav>
        </header>
        
        <main class="dashboard-main">
            <!-- License Revocation Component will be rendered here -->
            <div id="license-revocation-container"></div>
        </main>
    </div>

    <script type="module">
        import { initializeLicenseRevocation } from './dashboard/examples/license-revocation-example.js';
        
        // Initialize the license revocation interface
        document.addEventListener('DOMContentLoaded', () => {
            initializeLicenseRevocation('license-revocation-container');
        });
    </script>
</body>
</html>
`;

// Example integration with existing dashboard
export function integrateLicenseRevocationWithDashboard(): void {
  // This function shows how to integrate the license revocation component
  // with an existing dashboard application
  
  const dashboardContainer = document.querySelector('.dashboard-content');
  if (!dashboardContainer) {
    console.error('Dashboard container not found');
    return;
  }

  // Create a tab or section for license revocation
  const revocationSection = document.createElement('div');
  revocationSection.id = 'license-revocation-section';
  revocationSection.className = 'dashboard-section';
  revocationSection.style.display = 'none'; // Initially hidden

  dashboardContainer.appendChild(revocationSection);

  // Initialize the component in the section
  licenseRevocation.render(revocationSection);

  // Add navigation handler
  const navButton = document.querySelector('[data-section="license-revocation"]');
  if (navButton) {
    navButton.addEventListener('click', () => {
      // Hide other sections
      document.querySelectorAll('.dashboard-section').forEach(section => {
        (section as HTMLElement).style.display = 'none';
      });
      
      // Show license revocation section
      revocationSection.style.display = 'block';
      
      // Update active navigation
      document.querySelectorAll('.dashboard-nav a').forEach(link => {
        link.classList.remove('active');
      });
      navButton.classList.add('active');
    });
  }
}

// Export the component instance for external access
export { licenseRevocation };