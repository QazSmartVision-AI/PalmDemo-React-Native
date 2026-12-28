#import "Qsvpalm.h"

#if __has_include(<Qsvpalm/Qsvpalm-Swift.h>)
#import <Qsvpalm/Qsvpalm-Swift.h>
#else
#import "Qsvpalm-Swift.h"
#endif

// The TurboModule. Each method forwards to the Swift QsvpalmBackend, which runs the Palm SDK on its own queue.
@implementation Qsvpalm {
  QsvpalmBackend *_backend;
}

- (instancetype)init {
  if (self = [super init]) {
    _backend = [QsvpalmBackend new];
  }
  return self;
}

static void (^resolver(RCTPromiseResolveBlock resolve))(id) {
  return ^(id value) { resolve(value); };
}

static void (^rejecter(RCTPromiseRejectBlock reject))(NSString *, NSString *) {
  return ^(NSString *code, NSString *message) { reject(code, message, nil); };
}

- (void)applicationId:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  resolve(NSBundle.mainBundle.bundleIdentifier ?: @"");
}

- (void)create:(NSString *)license resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend createWithLicense:license resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)analyzePhoto:(NSString *)path maxEdge:(double)maxEdge
             resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend analyzePhotoWithPath:path maxEdge:(NSInteger)maxEdge resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)extractFrame:(BOOL)wantSharpness minSharpness:(double)minSharpness
             resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend extractFrameWithWantSharpness:wantSharpness minSharpness:minSharpness
                                  resolve:resolver(resolve) reject:rejecter(reject)];
}

- (void)releaseFrame {
  [_backend releaseFrame];
}

- (void)scores:(NSString *)probe templates:(NSArray *)templates
       resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_backend scoresWithProbe:probe templates:templates resolve:resolver(resolve) reject:rejecter(reject)];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeQsvpalmSpecJSI>(params);
}

+ (NSString *)moduleName {
  return @"Qsvpalm";
}

@end
