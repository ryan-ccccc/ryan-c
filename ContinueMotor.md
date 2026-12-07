<style>
header {
  display: none;
}

footer {
  display: none;
}

.wrapper {
  width: 95%;
  max-width: none;
  margin: 0 auto;
}

section {
  width: 100%;
  float: none;
}

body {
  padding: 20px;
}
</style>


## Day 1 — Restoring the 3D Scanner

### Context

Kaydon, Leo, and I are continuing the 3D scanner project that Kaydon and Thomas started last year. Our goal is to restore their scanner and develop software that uses its measurements to display the scanned object. This builds on my previous experience with Arduino inputs and connecting hardware to software, but introduces the challenge of turning distance readings into a representation of an object's shape.

[Kaydon's original Innovator's Journal](https://kfidak13.github.io/3d%20Scanner.html) provides background on the original project, including its testing, hardware, and problems.

### Understanding the Existing Project

The original project used a distance sensor mounted on a bracket attached to a stepper motor. The photos show an Arduino with a motor-driver shield, an external power supply, and the sensor assembly. The motor changes the direction the sensor faces so it can take measurements from different angles.

Kaydon's journal describes inconsistent distance readings and experiments with motor steps and delays. The previous team also found that securely mounting the sensor and keeping its angle consistent improved its behavior. These details give us specific things to investigate as we restore the scanner.

One useful piece of evidence is their graph comparing real-world distances with reported distances. The readings followed a trend, but the fitted line did not match perfect agreement. This means that getting a number from the sensor does not automatically mean the number is accurate. We will need to check the restored scanner's readings against known distances before relying on them to draw an object.

### Our Progress

Our first stage was restoring the existing scanner. We now have the hardware restored, shown in the photo below. However, having the assembly back together does not yet demonstrate that its readings are accurate or that it can generate a complete 3D scan.

<img width="569" height="427" alt="baee17b15a28f5b4b7bdb3fd0012b15c" src="https://github.com/user-attachments/assets/bd0cabc5-5767-4d07-8d95-598216c6d974" />

*Our restored scanner at the end of Day 1. This records the physical setup before further testing and development of the visualization software.*

We are building on Kaydon and Thomas's hardware and previous work rather than starting with a new scanner design. Our next task is to establish what the restored system can do reliably and then connect its measurements to software that displays them.

### How the Scanner Works

My current understanding is that the Arduino coordinates the motor and the distance sensor. The stepper motor moves the sensor through small increments. At each position, the sensor measures the distance to a surface. The program needs to associate each reading with the direction the sensor was facing.

The visualization software will then use the distance and angle together to calculate where a measured point belongs. Repeating this process produces a collection of points describing the surfaces the sensor can detect.

A single sweep only records one cross-section. To create a full 3D representation, we also need measurements at different heights or another controlled scanning angle. We still need to establish how our restored mechanism will collect those additional measurements. The old photos alone do not confirm that this part was completed.

### Testing and Goals for the Next Session

My next goal is to test the distance sensor with an object at several known distances and record repeated readings at each position. This will help us see whether errors are consistent or whether readings fluctuate while the object stays still.

We also need to test the motor separately and check that it moves in repeatable increments. After that, we can combine movement and measurement, checking whether a pause after each movement improves the readings. Changing one setting at a time will make it easier to identify what affects the results.

For the software, our first target is to display one sweep of measured points. Once that works, we can work toward collecting and displaying multiple layers. This gives us a smaller, testable goal before attempting a complete 3D object.

## Day 2 — Testing the Sensor and Creating the Scanning Software

### Getting Distance Readings

Today, Kaydon, Leo, and I got the sensor working with the Arduino code. We tested it using Kaydon's hand as the target and watched the reported distance change as he moved his hand closer to and farther from the scanner.

This showed that the sensor was responding to changes in distance. However, we have not yet compared those readings with a ruler, so this test confirmed that it responds rather than proving that its measurements are accurate.

<video controls playsinline preload="metadata"
       style="width: 100%; max-width: 600px; display: block; margin: 0 auto;">
  <source src="videos/scanner-distance-test-day2.mp4" type="video/mp4">
  Your browser does not support embedded video.
</video>

*Testing the sensor with Kaydon's hand. The Arduino code reports distance readings as he changes the distance between his hand and the scanner.*

### Using Claude to Create the Software

Once we had the sensor responding, we used Claude to create software intended to control the scanner and display its measurements in 3D. Claude generated the scanning software and Arduino firmware. Our role was to choose what we wanted the scanner to do and test whether the result works with our physical setup.

[Our scanner code repository](https://github.com/kfidak13/RLK)

The software includes controls to connect the Arduino, move the motors, adjust calibration, and start a scan. It also includes a 3D viewer and options to save and load scan data. We did not have enough time in class to test this software with the scanner, so we cannot yet say that it successfully produces a scan.

### How the Code Is Intended to Work

The browser connects to the Arduino through the Web Serial API. It sends movement commands so the sensor can scan across different horizontal and vertical positions. At each position, the Arduino pauses and collects several sensor readings. The firmware sorts those readings and selects a middle value to reduce the effect of unusually high or low readings.

The browser then combines the distance reading with the sensor's pan and tilt angles to calculate a point's position in 3D. Repeating this across the scanning area should build a point cloud, which is a collection of dots representing the surfaces detected by the sensor.

This helped me understand why a distance reading alone is not enough to create a 3D scan. The software also needs to know which direction the sensor was facing. If the angle calibration is wrong, the points could appear in the wrong places even when the distance readings are reasonable.

The current software is intended to display a point cloud. It does not yet create a solid, finished model that we could immediately 3D print.

### Understanding the Important Arduino Code

Claude created the firmware for the scanning software. This is the code we still need to test with the complete scanner, rather than the earlier code used to show the distance of Kaydon's hand.

#### Connecting the Code to the Hardware

```cpp
const int ENABLE_PIN = 8;
const int X_STEP_PIN = 2;
const int X_DIR_PIN = 5;
const int Y_STEP_PIN = 3;
const int Y_DIR_PIN = 6;
const int SENSOR_PIN = A3;
```

These constants identify the Arduino pins connected to the motor drivers and sensor. Each motor uses a STEP pin to tell it when to move and a DIR pin to choose the direction. The sensor sends its analog reading through A3. These assignments match the CNC shield's connections.

#### Receiving Commands from the Browser

```cpp
Serial.begin(115200);
Serial.println("ready");
```

The Arduino and browser communicate at 115200 baud. The Arduino sends `ready` when it starts so the browser knows the firmware is responding.

The firmware waits for a complete line of text and checks which command it received. For example, `M 3 0` requests three pan steps and no tilt movement, while `R` requests a sensor reading. This means the browser decides the scanning path, and the Arduino carries out each movement and measurement.

#### Moving the Motors

```cpp
void pulse(int stepPin) {
  digitalWrite(stepPin, HIGH);
  delayMicroseconds(2);
  digitalWrite(stepPin, LOW);
}
```

This function produces a short electrical pulse for a motor driver. The movement function repeats it for the requested number of steps, with a delay between pulses to control speed.

The code also tracks position using `panPos` and `tiltPos`. These values count the steps the program commanded. They do not measure the actual position, so if a motor jams or skips steps, the stored position could become incorrect.

#### Limiting the Tilt Movement

```cpp
const long newTilt = tiltPos + tilt;

if ((tilt > 0 && newTilt > tiltMax) ||
    (tilt < 0 && newTilt < tiltMin)) {
  Serial.println("err limit");
  return;
}
```

Before moving, the Arduino calculates where the tilt would end up. It refuses movement farther beyond the configured limits and sends `err limit` to the browser.

This matters because the screw linkage has limited travel. However, these software limits depend on us choosing a correct reference position and measuring the available movement. The Arduino cannot detect the physical end of the linkage by itself.

#### Reducing Unusual Sensor Readings

```cpp
const int SETTLE_MS = 100;
const int READINGS = 10;
const int READING_GAP_MS = 40;
```

Before taking a measurement, the code waits 100 milliseconds to let the mechanism settle. It then collects ten readings, spaced 40 milliseconds apart, and sorts them from lowest to highest.

```cpp
Serial.print("d ");
Serial.println(readings[READINGS / 2]);
```

The Arduino sends the upper middle reading from that sorted group. This reduces the influence of an unusually high or low reading compared with taking a simple average. It can reduce sudden spikes, but it does not correct a sensor that consistently measures the wrong distance.

The value sent is still a raw sensor reading. The browser converts it into centimeters and combines it with the pan and tilt angles to calculate a 3D point. Understanding this separation helps us troubleshoot: we can check the raw readings first, then the distance conversion, and finally where the points appear.

### What We Have Confirmed So Far

Our hand test showed that the sensor and Arduino can produce changing distance readings. The new scanning software has been created, but we have not tested the complete process of moving the motors, collecting readings, and displaying the resulting points on our hardware.

The repository includes simulated tests, but those cannot establish whether our physical scanner moves accurately or whether its linkage introduces errors. That is why I would describe the software as ready for testing rather than say that the scanner is finished.

### Goals for Next Class

Next class, our main goal is to connect the scanner to the new software and attempt a small scan. We will first check which motor controls pan and which controls tilt, then establish the tilt movement limits and measure how much the sensor's angle changes per motor step.

Before attempting a complicated object, we plan to test a flat surface at a known distance. This will give us something clear to compare with the displayed points. We will also compare the sensor's distance readings with a ruler.

If the result looks wrong, we will check the distance readings and motor movement separately, then change one setting at a time and repeat the test. I want to record the first result even if it is incomplete, because it will help us explain what failed and whether later changes actually improved it.

## Day 3: Getting the Scanner Moving Again

On Day 2, we saw the distance reading change when Kaydon moved his hand in front of the sensor. Today, Kaydon, Leo, and I tested whether the motors could move the scanner. We used Arduino test code that Kaydon generated with Claude.

At first, only one motor responded. Since we were picking up a build from last year, we needed to check which parts still worked. We also ran into trouble with the power supply. One thing I learned is that the Arduino can send sensor readings over USB even when the motors aren't getting the power they need. That gave us a reason to check the motor supply, although we couldn't say for sure that it caused the unresponsive motor.

By the end of class, we had both motors responding and the scanner moving again.

<video controls playsinline preload="metadata" style="display: block; width: 100%; max-width: 600px; margin: 0 auto;">
  <source src="videos/scanner-movement-day3.mp4" type="video/mp4">
</video>

*The restored scanner moving during our Arduino motor test.*

### How Our Motor Test Worked

Kaydon used Claude to generate the Arduino sketch we ran. The goal was to see whether both motors could move and reverse. This sketch runs on the Arduino by itself. It doesn't read the distance sensor or need the scanning software, so we could test the movement separately.

In `setup()`, the Arduino sets the motor control pins to `OUTPUT` and writes `LOW` to `ENABLE_PIN` (pin 8). That line stood out to me because `LOW` actually enables the drivers on our CNC shield. It gives them permission to move the motors, but they still need power from the motor supply.

The part that explains the movement in our video is the loop:

```cpp
void loop() {
  moveBoth(HIGH);
  moveBoth(LOW);
}
```

Here, `HIGH` and `LOW` are direction settings. Inside `moveBoth()`, the code sets the direction for both motors, then pulses both `STEP` pins 100 times. Each pulse tells each driver to move its motor one step. The 10,000-microsecond delay spaces the pulses about 10 milliseconds apart, so each movement takes roughly one second. The scanner pauses for half a second, reverses for 100 steps, and pauses again. That pattern repeats while the sketch is running.

One detail I learned is that 100 full steps is half a turn of our motor shaft, but it doesn't mean the sensor itself tilts 180 degrees. The screw linkage turns the motor's rotation into a smaller tilt movement and has limited travel. The sketch always sends the number of steps set in `STEPS`; it has no way to detect when the linkage reaches its limit.

This also helped me understand our troubleshooting. The sketch sends step commands to both drivers during the same loop. When only one motor moved, we knew the loop was running, but we couldn't tell from the code alone why the other motor stayed still. Seeing both motors move and reverse gave us evidence that both responded to the test. Checking whether the software can use those movements to build a scan is still a separate task.

### What comes next

We now have evidence that the sensor can detect a change in distance and that the motors can move the scanner. We still need to find out whether the software can match each reading to the direction the sensor was facing and plot it in the right place.

One option for next class is to scan something and see if the software works or not. The other is to improve the original design, starting with a base that can hold the scanner steady on its own. We will decide what direction to move towards next class.

## Day 4: Getting the Scanner Working

### From testing the motors to scanning

Today, we got the scanner movement and distance readings working together. The previous code was only a test to check whether the motors and their connections worked. It moved the motors back and forth, but it did not scan an object.

The new code actually performs a scan. X moves across a horizontal row while the sensor measures distance. After each row, Y moves upward by 10 microsteps, and X scans back in the opposite direction.

### Adjusting the movement

We tested the Y movement and chose the range from −90 to 360 microsteps because it worked best for our mechanism. This gives 450 microsteps of travel. With 10 microsteps between rows, the scanner takes 46 rows, including the starting row.

We also changed the X sweep from 90° to 45°. This required changing the movement count from 800 to 400 microsteps and updating the angle calculation displayed in the Serial Monitor. The Y values are only motor positions. We have not measured the actual tilt angle produced by the screw linkage.

### Fixing the sensor code

At first, the Serial Monitor kept displaying “No echo detected.” The AI-generated code assumed we were using an ultrasonic sensor, but our actual sensor was the Sharp GP2Y0A21YK0F infrared sensor. It was connected to CoolEn, 5V, and GND.

After we supplied the correct sensor model, the code was changed to read an analog voltage through A3 instead of waiting for an ultrasonic echo. This fixed the reading method, and we were able to get distance measurements in the Serial Monitor.

### How I understood the code

The pin settings at the beginning tell the Arduino where the motors and sensor are connected. Each motor has a direction pin and a step pin. The direction pin controls which way it turns, and pulses sent to the step pin control how far it moves. With our driver settings, each pulse represents one microstep.

The `moveAxis()` function sends these pulses and counts the commanded movement. I understood that this count does not prove the motor reached that position. If the motor gets stuck, the code will still count the pulses because there is no position sensor checking it.

The `runScan()` function controls the scanning sequence. X moves 16 microsteps between readings, pauses for a measurement, and continues until it finishes the row. Y then moves upward by 10 microsteps. X changes direction for the next row, creating a back-and-forth scanning pattern.

The `printDistance()` function takes five analog readings and averages them. It converts the average into a voltage, then uses an approximate formula to calculate distance in centimetres. These measurements still need to be checked against a ruler.

I also understood how to adjust the scanning range. Assuming a 200-step motor with 1/16 microstepping, one full rotation takes 3,200 microsteps. A 45° rotation is one eighth of a turn, so we set the X travel to 400 microsteps.

### Code That Controls the Scan

This is the section of our working code that controls the scanning sequence. The earlier code only tested whether the motors worked. This code moves X across each row and calls `recordPoint()` to take distance readings. After each row, it moves Y upward and reverses X for the next row. It uses the movement and sensor-reading functions defined elsewhere in the full program.

These settings give us a 45° X sweep and 10 microsteps of upward Y movement between rows:

```cpp
const long X_SWEEP_STEPS = 400;
const int X_SAMPLE_STEPS = 16;
const int Y_TRAVEL_STEPS = 450;
const int Y_ROW_STEPS = 10;
const int ROW_COUNT = Y_TRAVEL_STEPS / Y_ROW_STEPS + 1;
```

The function below uses those settings to complete the scan:

```cpp
void runScan() {
  Serial.println("Scan started.");

  for (int row = 0; row < ROW_COUNT; row++) {
    // Alternate X direction for each row.
    int direction = (row % 2 == 0) ? 1 : -1;

    // Take a reading at the beginning of the row.
    if (!recordPoint(row)) return;

    long remaining = X_SWEEP_STEPS;

    while (remaining > 0) {
      long amount = X_SAMPLE_STEPS;
      if (amount > remaining) amount = remaining;

      // Move X to the next measurement position.
      if (!moveAxis(
            X_STEP_PIN, X_DIR_PIN, X_FORWARD,
            direction, amount, xPosition)) {
        return;
      }

      remaining -= amount;

      // Read the sensor and print the measurement.
      if (!recordPoint(row)) return;
    }

    // Raise Y if another row remains.
    if (row < ROW_COUNT - 1) {
      if (!moveAxis(
            Y_STEP_PIN, Y_DIR_PIN, Y_UP,
            1, Y_ROW_STEPS, yPosition)) {
        return;
      }
    }
  }

  Serial.println("Scan complete: 46 rows.");
}
```

I understood that the outer `for` loop controls the rows, while the inner `while` loop controls movement across each row. `remaining` tracks how many X microsteps are left before reaching the end. The direction switches between `1` and `-1` on alternating rows. The final condition prevents Y from moving upward again after the last row.

<video controls playsinline preload="metadata" style="display: block; width: 100%; max-width: 600px; margin: 0 auto;">
  <source src="videos/scanner-working.mp4" type="video/mp4">
</video>

### Using AI and testing the result

We used ChatGPT to help turn the motor test into scanning code. We provided the pin connections, tested movement range, and the number of microsteps we wanted between rows. We tested the code on the hardware and corrected the sensor assumption when the distance readings did not work.

The commands made testing easier: `t` checks the distance without moving, `s` starts the scan, and `q` stops it. We still need to position the scanner at its starting point before running it because it cannot automatically find that position.

### Next class

Next class, our goal is to test the software Kaydon created earlier. Now that the scanner movement and distance readings work, we need to check whether his software can receive and use the data from this code.

## Day 5: Getting the Scanner Software Working

### Connecting the scanner and software

Today, we got the scanner software working with the hardware. The connections, motor movement, and distance readings now work together, and we were able to run a scan. Last class, we got the Arduino scanning code working. Today, we connected that progress to the software that controls and displays the scan.

Kaydon asked AI to update the software. We used the updated version as part of getting the system working.

[Updated scanner software](https://github.com/kfidak13/RLK/tree/d3995a5b0314dc1fafc8d93dbfa8fc18f211895c)

<img width="569" height="427" alt="1996a95a11bc18d7c6213698339b8e77" src="https://github.com/user-attachments/assets/a35eb3bd-8fe2-48c6-8c99-1ae932095b31" />

### How the software controls the scanner

One important difference from our earlier code is that the browser now organizes the scan. The Arduino listens for commands to move the motors or read the sensor instead of running the whole scanning pattern by itself.

In `webSerial.ts`, the software connects to the Arduino through Web Serial at 115200 baud. In `scanner.ts`, it sends commands such as `M` for movement and `R` for a sensor reading. It waits for the Arduino to reply before continuing, keeping the movement and readings in order.

This section shows the main sequence:

```ts
for (const pos of positions) {
  if (opts.signal.aborted) break;
  await moveTo(start.pan + pos.pan, start.tilt + pos.tilt);
  const raw = await s.read();
  opts.onSample({ panSteps: pos.pan, tiltSteps: pos.tilt, raw });
}
```

I understood this as moving to one position, waiting for the movement to finish, reading the sensor, and saving that reading with its motor position. The `await` statements are important because the program should not take the reading before the movement finishes.

### Creating the scanning pattern

The `sweepPositions()` function in `sweep.ts` creates the positions for each row. It reverses the horizontal order on alternating rows:

```ts
return tilts.flatMap((tilt, row) =>
  (row % 2 === 0 ? pans : pans.toReversed()).map((pan) => ({ pan, tilt })),
);
```

This produces the back-and-forth pattern we wanted. The scanner finishes one row, changes its tilt, and scans across in the opposite direction. The software also checks the requested scan against the configured tilt limits before starting.

### Reading the sensor and displaying the results

The updated Arduino firmware takes ten readings from the infrared sensor and sorts them. It sends back the upper middle reading instead of averaging them. This reduces the effect of an unusually high or low reading.

In `convert.ts`, the software converts the raw sensor value into voltage and then estimates the distance:

```ts
const volts = (raw * 5) / 1023;
const cm = cal.curveA * Math.pow(volts, cal.curveB);
```

The calibration values control the distance formula. The code filters out calculated distances outside the 10–80 cm range. It can then combine distance with the horizontal and vertical angles to calculate a point's position in 3D space.

`PointCloud.tsx` uses Three.js to display these points and colour them according to distance. I understood that collecting readings and displaying an accurate shape are separate steps. The movement-to-angle settings must match our hardware, especially because the screw linkage affects the sensor's tilt.

### AI Use and Testing

Kaydon asked AI to update the scanner software. We connected the hardware and tested the updated software with the scanner. The calibration is working, and we were able to get the motor movement and distance readings working together.

Reviewing the code helped me understand how the software sends movement commands, waits for the Arduino to respond, and saves each sensor reading with its motor position.

### Video of the scanner working

<video controls playsinline preload="metadata" style="display: block; width: 100%; max-width: 600px; margin: 0 auto;">
  <source src="videos/software-working.mp4" type="video/mp4">
</video>

This video shows the scanner running after we got the connections and software working together.

### Current Problem and Next Steps

The software currently runs on Kaydon’s laptop, but we have not yet got it running on everyone else’s laptops. This means we still depend on his laptop to use the scanner.

Next class, our goal is to get the software running locally on each person's laptop. We need to check which programs and dependencies are required, test the setup on another laptop, and write down the steps so everyone can launch the software and connect to the scanner.

## Day 6: Testing the Published Website and Improving the Scan

### Getting the Website Working for Everyone

Between Day 5 and Day 6, Kaydon published the scanner website. This solved our previous problem of depending on his laptop to run the software. Everyone in the group could now open the website on their own laptop.

The repository now includes a GitHub Actions workflow that builds and publishes the website through GitHub Pages when changes are pushed to the main branch.

[Scanner website](https://kfidak13.github.io/RLK/)

[Code version reviewed for Day 6](https://github.com/kfidak13/RLK/tree/738457a70024b9d04109b4c2c46f9baf71bcd078)

<img width="573" height="317" alt="Screenshot 2026-11-17 at 8 53 37 AM" src="https://github.com/user-attachments/assets/a3bd94d9-5711-4a9b-a908-64d17055d426" />

*The website at the beginning of class, before our updates.*

<img width="427" height="569" alt="703d4842ab2976134b25f0915ebeff06" src="https://github.com/user-attachments/assets/4fd339dd-3e82-4838-ba4d-7da58e70848e" />

*Our first test after getting the website working for all group members.*

### Scanning Leo’s Water Bottle

We tried scanning Leo’s water bottle. The scanner collected readings and produced a result, but it did not show the bottle’s shape accurately. We could mainly tell that something was in front of the background. Detecting an object was working, but the result was not yet a clear 3D representation of the bottle.

We asked Claude to help improve the software and Arduino code. We wanted to collect more measurement points and make the object easier to distinguish from the background. We also wanted a setting that could hide readings beyond a chosen distance.

### Collecting More Points

One important setting is the number of Y microsteps between rows. Reducing this number puts the rows closer together and collects more measurements over the same vertical travel.

The Arduino now calculates the number of rows from the selected setting:

```cpp
int rowCount() {
  return Y_TRAVEL_STEPS / yRowSteps + 1;
}
```

For example, with 450 microsteps of vertical travel, 10 microsteps per row gives 46 rows. Changing this to 5 gives 91 rows. This provides more samples, although it also takes longer and does not automatically make each distance reading more accurate.

The X sweep setting changes how wide each row is. The horizontal spacing between readings is still set to 16 microsteps in the Arduino code, so increasing the sweep covers a wider area rather than making the horizontal measurements closer together.

### Hiding the Background

The updated website includes a “Hide points farther than” setting. This lets us choose a maximum distance for the displayed points.

The main filtering line is:

```ts
points.filter((p) => p.cm <= maxCm)
```

I understood this as checking each point’s distance and only displaying it if it is within the limit we entered. This should help isolate the water bottle from a background farther away.

The filter hides points in the display rather than stopping the sensor from measuring them. The original readings are still available in the CSV export, so we can change the filter without losing the collected data.

### Fixing the Website Settings

After the update, we found another problem. Changing settings such as “X sweep per row” and “Y per row” on the website did not actually change how the Arduino scanned. The website values had changed, but the Arduino was still using its previous settings.

We updated the connection between the website controls and the Arduino firmware. Before starting a scan, the website now sends:

```ts
await send(`x ${sweepMicrosteps(sweepDeg)}`);
await send(`y ${yRow}`);
await send("s");
```

The first command converts the requested X angle into microsteps and sends it to the Arduino. The second sends the Y movement between rows. The final command starts the scan.

On the Arduino, the sweep and row spacing are now adjustable variables:

```cpp
long xSweepSteps = 400;
int yRowSteps = 10;
```

The firmware reads the new values from the serial commands and uses them in the scanning loop. This changes the settings used by the running program rather than rewriting the Arduino source code every time we adjust a control.

The Arduino also prints its settings back to the website. The website compares these with the requested values and displays a message if they do not match. This helps us notice when an older Arduino sketch is ignoring the controls.

### Updating the Arduino and Testing Again

The website now has an “Update Arduino” button that uploads the scanner firmware through the browser. The publishing workflow includes a compiled copy of the sketch with the website, so the updated firmware is available alongside the interface.

After updating, we tested the scanner again and confirmed that the settings and scanning were working. This fixed the problem of changing values on the website without changing the actual motor movement.

<img width="576" height="320" alt="Screenshot 2026-11-17 at 9 47 57 AM" src="https://github.com/user-attachments/assets/b0913331-f0cc-4e42-85e1-6d0beb43346c" />

*The updated website at the end of class, with the scanning controls and distance filter.*

<video controls playsinline preload="metadata" style="display: block; width: 100%; max-width: 600px; margin: 0 auto;">
  <source src="videos/DAY6_test.mp4" type="video/mp4">
</video>

### AI Use and Next Steps

We used Claude to help update the software and code after observing problems in the water bottle scan. We supplied the problems we saw and the changes we wanted, then tested the updated system on the hardware. The settings problem showed that a working control on the webpage does not necessarily mean the Arduino is receiving and using that value.

Next, we need to repeat the water bottle scan with closer rows and a suitable background-distance limit. We can then compare the results with our first attempt and see whether the bottle’s shape is easier to recognize.

## Day 7: Scanning a Skull and Testing Calibration

### Testing the Scanner

Today, we spent the class trying to scan a skull. After getting the website controls and Arduino working together, we wanted to see whether the scanner could capture a more detailed object.

The scanner ran, but we were not able to get an accurate result. We tried adjusting the calibration through the software, but the scan still did not represent the skull’s shape clearly.

<img width="320" height="427" alt="8c68323c1d8c37d9804f4413d70565c6" src="https://github.com/user-attachments/assets/e94b3ba4-8094-437c-b25a-1f2a2eeb476c" />

*The scanner collecting readings from the skull during our test.*

### Working on Calibration

We focused on the software calibration because the displayed shape depends on how the program combines distance readings with the sensor’s angle. If the angle values do not match the actual movement, the software can place points incorrectly even when the distance readings are reasonable.

We tried to improve the result through the software, but we did not identify the cause by the end of class. The test showed that getting the motors and website to communicate was only one part of the process. We still need to check whether the measurements and calculated positions match the physical object.

### Couldn't Complete Much Progress This Class

We couldn't make much progress this class because we spent most of it testing the software, and scanning an object takes a while. Additionally, our testing time was cut short because each group had to present their scanners to the class, which took up a lot of time.

### Next Class: Finding the Problem

Next class, we need to troubleshoot the inaccurate scan rather than keep changing settings without knowing which part is wrong. The software is one possible cause, but we also need to check the sensor readings and mechanical movement.

We will start with a flat surface at a measured distance and compare the scanner’s readings with a ruler. Then we will check whether the actual horizontal movement and vertical tilt match the angles used by the software. This is especially important for Y because the screw linkage may not produce equal angle changes for equal numbers of microsteps.

If the distance and movement checks work, we can focus on the code that converts those measurements into 3D points. We should change one setting at a time and save the results so we can tell whether each adjustment improves the scan. Once a simple surface scans correctly, we can try the skull again.

## Day 8: Checking Reading Stability and Adjusting the Hardware

### Improving the Software

After the inaccurate skull scan last class, we worked on changes suggested by Leo’s AI. Instead of only changing the displayed shape, this update focuses on checking whether the sensor readings are consistent. This should help us identify unreliable measurements before assuming that every point represents the object correctly.

[Updated scanner code](https://github.com/kfidak13/RLK/commit/cf9eabe)

### Using the Median and Checking Variation

Previously, the Arduino averaged five sensor readings at each position. The updated code sorts those readings and uses the middle value, or median:

```cpp
int raw = readings[SAMPLES / 2];
```

With five readings, this selects the third value after sorting. I understood why this could help: one unusually high or low reading can pull an average away from the other values, while the median is less affected by that isolated spike.

The code also calculates the difference between the highest and lowest readings and converts it into volts:

```cpp
spread = (readings[SAMPLES - 1] - readings[0])
         * ADC_REFERENCE_V / 1023.0;
```

This value is called the spread. A small spread means the readings at that position were close together. A large spread means they disagreed. Consistent readings can still be inaccurate, so this checks stability rather than proving that the distance is correct.

### Retrying Unstable Measurements

The updated code uses these settings:

```cpp
const int SAMPLES = 5;
const int MAX_RETRIES = 2;
const float UNSTABLE_SPREAD_V = 0.15;
```

If the spread is greater than 0.15 V, the scanner takes another set of readings. It can retry twice, giving three attempts in total. If the final set still disagrees too much, the output labels that point as `Unstable`.

Every measurement also reports its spread. This gives us more information than a distance value alone and should help us investigate whether inconsistent readings are contributing to the distorted scans.

### Changes to the Website

The website now counts unstable readings alongside invalid readings. The “Test 10 readings” feature reports instability and the worst spread when it identifies unstable measurements. The page can also warn us when at least 10% of a scan’s readings are unstable, suggesting that we check for movement in the mount or problems with the target surface.

The CSV export includes `spread_v` and `unstable` columns. This means we can review the questionable points after saving a scan. The update flags unstable readings rather than automatically removing them from the image.

The software also includes a sensor-offset setting to account for the distance between the sensor’s front and the scanner’s pivot. This adjusts where the software places the points, but it does not replace checking the sensor’s distance formula against real measurements.

### What Has Been Tested So Far

The AI’s update report said that five scripted sensor tests passed, including steady readings, a temporary spike, and readings that remained unstable. It also reported that 78 webpage tests, the Arduino sketch compilation, and the production build passed. A simulated Arduino was used to check the website warnings and CSV output.

These were computer tests, not tests on our physical scanner. We have not yet confirmed that the update improves the skull scan. We still need to upload the new sketch using “Update Arduino” and test the actual readings.

### Working on the Hardware

We also spent a large part of class trying to shorten an extra-long nail in the scanner. We used a saw to try to cut it down. This took longer than expected and used time that we could otherwise have spent testing the software changes.

<img width="320" height="427" alt="b25fe2de90a43c542a90f0d306a4d017" src="https://github.com/user-attachments/assets/b6534761-b798-42db-9252-609e3e5c8096" />

### Next Steps

Next class, we need to upload the updated firmware and test it on a flat piece of cardboard at measured distances, such as 15, 20, 30, and 40 cm. We can use “Test 10 readings” at each distance and compare the results with a ruler.

This will help us separate two problems: readings that vary between attempts and readings that stay consistent but give the wrong distance. We can then use the measurements to adjust the distance formula if needed. Once those checks work, we can return to scanning the skull and compare the result with our earlier attempt.

## Day 9: Replacing the Nail and Investigating Unstable Readings

### Replacing the Shortened Nail

Last class, we used a saw to shorten the extra-long nail in the scanner. However, cutting it left the bottom uneven. This part needed to be smooth to hold the motor tip securely, and the cut surface made that support unstable.

We replaced it with a shorter nail instead of continuing to use the one we had cut. The original adjustment solved the length problem but created another problem with how the nail supported the motor tip.

<img width="427" height="320" alt="3a0514fddebb16922fec4591d72874ed" src="https://github.com/user-attachments/assets/21a45c56-c606-4f00-b947-11a1f59421a1" />

*The shorter nail we used to replace the original nail with the uneven cut end.*

### Testing the Scanner

When we ran a scan, the software displayed this message:

> 88 readings in this scan were unstable (the sensor's samples disagreed), so some points may be in the wrong place. Check the mount isn't wobbling, and try a matte surface.

<img width="569" height="427" alt="8145d5c175cf8421db16694df67e8515" src="https://github.com/user-attachments/assets/3f35442c-4b90-4027-9808-3f41ab947e4d" />

*The website reported 88 unstable readings during our scan.*

The new checking system was identifying measurements where the sensor readings disagreed too much, even after retrying them. This gave us a specific result to investigate instead of only seeing that the final scan looked inaccurate.

### Understanding the Problem

The warning means that repeated readings taken at the same scanner position were not consistent. Since the software uses distance to calculate where each point belongs, this variation could place points incorrectly and distort the displayed shape.

The message suggested checking for a wobbling mount and trying a matte surface, but those were possible causes rather than a confirmed diagnosis. We still do not know what caused the unstable readings. We also cannot yet say whether replacing the nail reduced the problem because we did not make a controlled comparison before and after the replacement.

### Next Class

Next class, we will continue troubleshooting. We should start with the scanner stationary and aimed at a flat, matte surface at a measured distance. Using “Test 10 readings” will let us check whether the readings remain unstable without the motors moving.

Then we can compare that result with readings collected during a scan. We also need to check that the mount stays secure and that the sensor wires do not loosen as it moves. We will change one thing at a time and record the results so we can identify the cause rather than keep adjusting the software without knowing what is wrong.

## Day 10: Stabilizing the Scanner and Updating the 3D Display

### Securing the Scanner

Today, we secured the scanner to a box using tape to help keep it steady while taking measurements. This addressed possible movement in the setup, although we have not confirmed how much it improved the readings.

<img width="960" height="1280" alt="de139b42cf5c8bc4de64f2d5315d12ab" src="https://github.com/user-attachments/assets/b4d193ef-a248-4910-aec0-e7e2a336bd74" />

*The scanner secured to a box with tape during our final class.*

### Building a Surface from the Points

The latest software update adds surface reconstruction. Instead of only displaying separate dots, the software can connect neighbouring points with triangles to create a surface.

[Latest software update](https://github.com/kfidak13/RLK/commit/de1fdda)

The `buildSurface()` function organizes the scan readings into rows and columns. Before connecting them, it excludes unstable readings, missing distances, and points beyond the selected distance limit:

```ts
const usable = r.cm !== null && !r.unstable && !(r.cm > opts.maxCm);
grid[row][col] = usable ? r.cm : null;
```

I understood that this prevents questionable readings from being used directly to build the surface. It does not fix the sensor readings themselves.

### Cleaning and Smoothing the Scan

The new `cleanGrid()` function compares each point with nearby readings. It can replace an isolated spike with the neighbouring median and fill a missing point when at least six surrounding neighbours have distances.

These replacements are estimates based on nearby measurements. They can make the surface look more complete, but they are not additional measurements taken by the scanner.

The website also has a smoothing setting from zero to five passes. Each pass reduces small variations by combining a point with nearby points at similar distances. When joining points into triangles, the code rejects connections with a distance difference greater than 4 cm:

```ts
if (Math.max(...present) - Math.min(...present) > EDGE_CM) return;
```

This helps avoid joining an object to a background much farther away. I understood why we should still compare the surface with the original points: smoothing can make a result look cleaner while also changing real details.

### Viewing and Saving the Result

The website now has “Points,” “Surface,” and “Both” display options. “Both” allows us to compare the original points with the reconstructed surface. The “Spin” button rotates the view on screen, and the page shows approximate dimensions calculated from the surface.

“Load CSV” lets us reopen a saved scan without running the scanner again. “Save 3D model” exports the surface as an STL file for other 3D software. This exports the reconstructed surface, but it does not automatically produce a complete model of every side of the object.

This update changes how the website processes and displays the data. It does not change the Arduino firmware or resolve the cause of unstable sensor readings.

### Final Project Summary

We started by testing whether the motors worked, then developed a scanning sequence that collected distance readings. We connected the scanner to a published website, made the movement settings adjustable, and added tools for identifying unreliable measurements. The latest update gives us a way to turn those measurements into a surface and export it.

The scanner could collect and display data, but we had not demonstrated a consistently accurate 3D scan by the final day. Our water bottle and skull tests showed that detecting something in front of the background was different from capturing its shape accurately.

We used AI assistance to develop and revise the software, while our group tested the hardware and identified problems through the results. I learned how motor positions and distance readings determine where points appear in 3D space. I also learned that a smoother-looking model is not proof of greater accuracy. If we continued, we would focus on getting stable measurements and comparing the scans with objects of known dimensions.

## Links & references

**Datasheets and parts**

- [Sharp GP2Y0A21YK0F datasheet](https://global.sharp/products/device/lineup/data/pdf/datasheet/gp2y0a21yk_e.pdf) and [Pololu's product page](https://www.pololu.com/product/136) for the IR sensor
- [Allegro A4988 datasheet](https://www.allegromicro.com/-/media/files/datasheets/a4988-datasheet.pdf) and [Pololu's A4988 driver page](https://www.pololu.com/product/1182), including setting the current limit
- [Protoneer Arduino CNC Shield](https://blog.protoneer.co.nz/arduino-cnc-shield/), the original shield our clone is based on
- [GRBL's wiring guide](https://github.com/gnea/grbl/wiki/Connecting-Grbl), which shows the shield's pin layout, including CoolEn on A3
- [Arduino Uno Rev3 documentation](https://docs.arduino.cc/hardware/uno-rev3/)
- [NEMA 17 stepper motors on the RepRap wiki](https://reprap.org/wiki/NEMA_17_Stepper_motor)

**Software**

- [arduino-cli documentation](https://arduino.github.io/arduino-cli/latest/)
- [Web Serial API on MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)
- [three.js documentation](https://threejs.org/docs/)
- [Next.js documentation](https://nextjs.org/docs)

**Our project**

- [RLK repository](https://github.com/kfidak13/RLK), with all of the code
- [The firmware](https://github.com/kfidak13/RLK/blob/main/firmware/scanner/scanner.ino) and [the web page](https://github.com/kfidak13/RLK/tree/main/web)
- [The design document](https://github.com/kfidak13/RLK/blob/main/docs/superpowers/specs/2026-11-02-3d-scan-viewer-design.md)
- [The hardware checklist](https://github.com/kfidak13/RLK/blob/main/docs/hardware-checklist.md)
