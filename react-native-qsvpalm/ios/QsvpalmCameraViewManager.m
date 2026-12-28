#import <React/RCTViewManager.h>
#import "QsvpalmCameraView.h"

@interface QsvpalmCameraViewManager : RCTViewManager
@end

@implementation QsvpalmCameraViewManager

RCT_EXPORT_MODULE(QsvpalmCameraView)

- (UIView *)view {
  return [[QsvpalmCameraView alloc] initWithFrame:CGRectZero];
}

RCT_EXPORT_VIEW_PROPERTY(facing, NSString)
RCT_EXPORT_VIEW_PROPERTY(active, BOOL)
RCT_EXPORT_VIEW_PROPERTY(onFrame, RCTDirectEventBlock)
RCT_EXPORT_VIEW_PROPERTY(onError, RCTDirectEventBlock)

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

@end
