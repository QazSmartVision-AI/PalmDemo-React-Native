#import "QsvpalmCameraView.h"

#if __has_include(<Qsvpalm/Qsvpalm-Swift.h>)
#import <Qsvpalm/Qsvpalm-Swift.h>
#else
#import "Qsvpalm-Swift.h"
#endif

@implementation QsvpalmCameraView {
  QsvpalmCameraController *_controller;
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    self.backgroundColor = UIColor.blackColor;
    _controller = [[QsvpalmCameraController alloc] init];
    [_controller attachToView:self];
    __weak QsvpalmCameraView *weakSelf = self;
    _controller.onFrame = ^(NSDictionary *frame) {
      QsvpalmCameraView *view = weakSelf;
      if (view.onFrame) view.onFrame(frame);
    };
    _controller.onError = ^(NSDictionary *error) {
      QsvpalmCameraView *view = weakSelf;
      if (view.onError) view.onError(error);
    };
  }
  return self;
}

- (void)layoutSubviews {
  [super layoutSubviews];
  [_controller layoutWithBounds:self.bounds];
}

- (void)didMoveToWindow {
  [super didMoveToWindow];
  [self updateRunning];
}

- (void)setFacing:(NSString *)facing {
  _facing = [facing copy];
  [self updateRunning];
}

- (void)setActive:(BOOL)active {
  _active = active;
  [self updateRunning];
}

// The camera runs only while the view is active and on screen.
- (void)updateRunning {
  BOOL running = self.active && self.window != nil;
  [_controller setRunning:running front:[self.facing isEqualToString:@"front"]];
}

@end
