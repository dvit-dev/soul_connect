import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  private var privacyOverlay: UIView?
  private var secureField: UITextField?

  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    window = UIWindow(frame: UIScreen.main.bounds)

    factory.startReactNative(
      withModuleName: "SoulConnect",
      in: window,
      launchOptions: launchOptions
    )

    setupScreenProtection()

    return true
  }

  private func setupScreenProtection() {
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleScreenCaptureChanged),
      name: UIScreen.capturedDidChangeNotification,
      object: nil
    )

    DispatchQueue.main.async { [weak self] in
      guard let self = self, let win = self.window else { return }
      self.attachSecureLayer(to: win)
      self.updatePrivacyOverlay()
    }
  }

  private func attachSecureLayer(to win: UIWindow) {
    guard secureField == nil else { return }
    let field = UITextField()
    field.isSecureTextEntry = true
    field.isUserInteractionEnabled = false
    field.backgroundColor = .clear
    field.frame = win.bounds
    field.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    win.addSubview(field)
    field.layoutIfNeeded()
    if let superlayer = win.layer.superlayer,
       let secureSublayer = field.layer.sublayers?.first {
      superlayer.addSublayer(field.layer)
      secureSublayer.addSublayer(win.layer)
    }
    secureField = field
  }

  @objc private func handleScreenCaptureChanged() {
    DispatchQueue.main.async { [weak self] in
      self?.updatePrivacyOverlay()
    }
  }

  private func updatePrivacyOverlay(forceBlack: Bool = false) {
    guard let win = window else { return }
    let shouldBlock = forceBlack || UIScreen.main.isCaptured
    if shouldBlock {
      if privacyOverlay == nil {
        let overlay = UIView(frame: win.bounds)
        overlay.backgroundColor = .black
        overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        win.addSubview(overlay)
        privacyOverlay = overlay
      } else if let overlay = privacyOverlay {
        win.bringSubviewToFront(overlay)
      }
    } else {
      privacyOverlay?.removeFromSuperview()
      privacyOverlay = nil
    }
  }

  func applicationWillResignActive(_ application: UIApplication) {
    updatePrivacyOverlay(forceBlack: true)
  }

  func applicationDidBecomeActive(_ application: UIApplication) {
    updatePrivacyOverlay(forceBlack: false)
  }

  // Deep links: soulconnect://reset_password?token=...
  func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal links: https://soulconect.com/reset_password?token=...
  func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    return RCTLinkingManager.application(
      application,
      continue: userActivity,
      restorationHandler: restorationHandler
    )
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
