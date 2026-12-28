#import <UIKit/UIKit.h>
#import <React/RCTComponent.h>

// The live camera view. Props: facing, active. Events: onFrame, onError.
@interface QsvpalmCameraView : UIView

@property (nonatomic, copy) NSString *facing;
@property (nonatomic, assign) BOOL active;
@property (nonatomic, copy) RCTDirectEventBlock onFrame;
@property (nonatomic, copy) RCTDirectEventBlock onError;

@end
