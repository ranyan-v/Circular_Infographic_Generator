/*
 * Circular Infographic Generator
 * Generation Controller (Phase 1)
 *
 * This module validates a configuration, calls the completed geometry and
 * drawing modules, builds the Illustrator layer hierarchy, and returns a
 * structured result. It does not display dialogs.
 *
 * Lengths and offsets in the configuration are millimeters; angles are
 * degrees; colors are RGB triplets (0..255); text sizes are points.
 *
 * Manual item angles are specified in the unrotated diagram. The configured
 * Rotation is added once to both category start angles and manual item angles.
 */

function generateCircularInfographic(configuration) {
    function finiteGeneratorNumber(value, description) {
        if (typeof value !== "number" || !isFinite(value)) {
            throw new Error(description + " must be a finite number.");
        }
    }

    function nonEmptyGeneratorString(value, description) {
        if (typeof value !== "string" ||
            value.replace(/^\s+|\s+$/g, "").length === 0) {
            throw new Error(description + " cannot be empty.");
        }
    }

    function validateGeneratorRgb(channels, description) {
        if (!(channels instanceof Array) || channels.length !== 3) {
            throw new Error(description + " must contain three RGB channels.");
        }
        var channelIndex;
        for (channelIndex = 0; channelIndex < 3; channelIndex++) {
            finiteGeneratorNumber(channels[channelIndex], description);
            if (channels[channelIndex] < 0 || channels[channelIndex] > 255) {
                throw new Error(description + " channels must be between " +
                    "0 and 255.");
            }
        }
    }

    function validateGeneratorFont(fontName, description) {
        if (typeof fontName === "undefined") {
            return;
        }
        nonEmptyGeneratorString(fontName, description);
        var fontObject;
        try {
            fontObject = app.textFonts.getByName(fontName);
        } catch (fontLookupError) {
            throw new Error(description + " was not found: " + fontName);
        }
        if (!fontObject || fontObject.name !== fontName) {
            throw new Error(description + " was not found: " + fontName);
        }
    }

    function validateGeneratorConfiguration(config) {
        if (!config || typeof config !== "object") {
            throw new Error("A generator configuration is required.");
        }
        if (!(config.categories instanceof Array) ||
            config.categories.length === 0) {
            throw new Error("At least one category is required.");
        }
        if (config.distributionMode !== "equal" &&
            config.distributionMode !== "proportional" &&
            config.distributionMode !== "manual") {
            throw new Error("Distribution mode must be equal, proportional, " +
                "or manual.");
        }

        finiteGeneratorNumber(config.categoryGapDegrees, "Category Gap");
        finiteGeneratorNumber(config.itemGapDegrees, "Item Gap");
        finiteGeneratorNumber(config.startingAngleDegrees, "Starting Angle");
        finiteGeneratorNumber(config.rotationDegrees, "Rotation");
        finiteGeneratorNumber(config.outerRadiusMm, "Outer Radius");
        finiteGeneratorNumber(config.innerRadiusMm, "Inner Radius");
        finiteGeneratorNumber(config.iconDistanceMm, "Icon Distance");
        if (config.categoryGapDegrees < 0 || config.itemGapDegrees < 0 ||
            config.iconDistanceMm < 0) {
            throw new Error("Category Gap, Item Gap, and Icon Distance " +
                "cannot be negative.");
        }
        if (config.outerRadiusMm <= config.innerRadiusMm ||
            config.innerRadiusMm <= 0) {
            throw new Error("Radii must satisfy 0 < Inner Radius < Outer Radius.");
        }

        var itemAppearance = config.itemAppearance;
        if (!itemAppearance || typeof itemAppearance !== "object") {
            throw new Error("Item appearance settings are required.");
        }
        finiteGeneratorNumber(itemAppearance.iconDiameterMm,
            "Icon Diameter");
        finiteGeneratorNumber(itemAppearance.iconStrokeWidthMm,
            "Icon Stroke Width");
        finiteGeneratorNumber(itemAppearance.fontSizePt,
            "Item Label Font Size");
        if (typeof itemAppearance.maxTextWidthMm !== "undefined") {
            finiteGeneratorNumber(itemAppearance.maxTextWidthMm,
                "Maximum Item Label Width");
            if (itemAppearance.maxTextWidthMm < 0) {
                throw new Error("Maximum Item Label Width cannot be negative.");
            }
        }
        validateGeneratorFont(itemAppearance.fontName,
            "Item Label Font");
        finiteGeneratorNumber(itemAppearance.textOffsetMm,
            "Item Label Distance");
        if (itemAppearance.iconDiameterMm <= 0 ||
            itemAppearance.iconStrokeWidthMm < 0 ||
            itemAppearance.fontSizePt <= 0 ||
            itemAppearance.textOffsetMm < 0) {
            throw new Error("Icon diameter and font size must be positive; " +
                "stroke width and label distance cannot be negative.");
        }
        validateGeneratorRgb(itemAppearance.iconStrokeColor,
            "Icon Stroke Color");
        validateGeneratorRgb(itemAppearance.iconFillColor,
            "Icon Fill Color");
        validateGeneratorRgb(itemAppearance.textColor, "Item Text Color");

        var labelSettings = config.categoryLabels;
        if (!labelSettings || typeof labelSettings !== "object" ||
            (labelSettings.mode !== "curved" &&
                labelSettings.mode !== "horizontal")) {
            throw new Error("Category label mode must be curved or horizontal.");
        }
        finiteGeneratorNumber(labelSettings.fontSizePt,
            "Category Label Font Size");
        finiteGeneratorNumber(labelSettings.radialOffsetMm,
            "Category Label Radial Offset");
        if (labelSettings.fontSizePt <= 0 ||
            (config.innerRadiusMm + config.outerRadiusMm) / 2 +
                labelSettings.radialOffsetMm <= 0) {
            throw new Error("Category label size and resulting radius must " +
                "be positive.");
        }
        validateGeneratorRgb(labelSettings.textColor,
            "Category Label Text Color");
        validateGeneratorFont(labelSettings.fontName, "Category Label Font");

        if (!config.centerCircle ||
            typeof config.centerCircle.enabled !== "boolean") {
            throw new Error("Center Circle settings are required.");
        }
        if (config.centerCircle.enabled) {
            finiteGeneratorNumber(config.centerCircle.diameterMm,
                "Center Circle Diameter");
            finiteGeneratorNumber(config.centerCircle.strokeWidthMm,
                "Center Circle Stroke Width");
            if (config.centerCircle.diameterMm <= 0 ||
                config.centerCircle.strokeWidthMm < 0) {
                throw new Error("Center circle diameter must be positive and " +
                    "stroke width cannot be negative.");
            }
            validateGeneratorRgb(config.centerCircle.strokeColor,
                "Center Circle Stroke Color");
        }

        if (!config.optimization ||
            typeof config.optimization.enabled !== "boolean") {
            throw new Error("Optimization settings are required.");
        }
        if (config.optimization.enabled) {
            finiteGeneratorNumber(config.optimization.collisionPaddingMm,
                "Collision Padding");
            finiteGeneratorNumber(config.optimization.adjustmentStepMm,
                "Radial Adjustment Step");
            finiteGeneratorNumber(
                config.optimization.maxRadialAdjustmentMm,
                "Maximum Radial Adjustment");
            finiteGeneratorNumber(config.optimization.maxIterations,
                "Optimization Iteration Limit");
            if (config.optimization.collisionPaddingMm < 0 ||
                config.optimization.adjustmentStepMm <= 0 ||
                config.optimization.maxRadialAdjustmentMm < 0 ||
                config.optimization.maxIterations < 0 ||
                Math.floor(config.optimization.maxIterations) !==
                    config.optimization.maxIterations) {
                throw new Error("Invalid layout optimization settings.");
            }
        }

        var categoryIndex;
        for (categoryIndex = 0; categoryIndex < config.categories.length;
            categoryIndex++) {
            var category = config.categories[categoryIndex];
            if (!category || typeof category !== "object") {
                throw new Error("Category " + (categoryIndex + 1) +
                    " is invalid.");
            }
            nonEmptyGeneratorString(category.name,
                "Category " + (categoryIndex + 1) + " name");
            validateGeneratorRgb(category.color,
                "Category " + category.name + " color");
            if (!(category.items instanceof Array) ||
                category.items.length === 0) {
                throw new Error("Category " + category.name +
                    " must contain at least one item.");
            }
            if (config.distributionMode === "manual") {
                finiteGeneratorNumber(category.angleDegrees,
                    "Manual angle for category " + category.name);
                if (category.angleDegrees <= 0) {
                    throw new Error("Manual category angles must be positive.");
                }
            }

            var itemIndex;
            for (itemIndex = 0; itemIndex < category.items.length;
                itemIndex++) {
                var item = category.items[itemIndex];
                if (!item || typeof item !== "object") {
                    throw new Error("Item " + (itemIndex + 1) +
                        " in " + category.name + " is invalid.");
                }
                nonEmptyGeneratorString(item.name,
                    "Item " + (itemIndex + 1) + " in " + category.name +
                        " name");
                if (typeof item.manualAngle !== "undefined") {
                    finiteGeneratorNumber(item.manualAngle,
                        "Manual angle for item " + item.name);
                }
            }
        }
    }

    function artboardCenterInMillimeters(documentRef) {
        var artboard = documentRef.artboards[
            documentRef.artboards.getActiveArtboardIndex()
        ];
        var rect = artboard.artboardRect;
        var topLeft = documentRef.convertCoordinate(
            [rect[0], rect[1]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var bottomRight = documentRef.convertCoordinate(
            [rect[2], rect[3]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var left = Math.min(topLeft[0], bottomRight[0]);
        var right = Math.max(topLeft[0], bottomRight[0]);
        var top = Math.max(topLeft[1], bottomRight[1]);
        var bottom = Math.min(topLeft[1], bottomRight[1]);
        var pointsToMm = 25.4 / 72;
        return {
            xMm: ((left + right) / 2) * pointsToMm,
            yMm: ((top + bottom) / 2) * pointsToMm
        };
    }

    function categoryGroupName(categoryIndex, categoryName) {
        var number = String(categoryIndex);
        if (number.length < 2) {
            number = "0" + number;
        }
        return "Category " + number + " - " + categoryName;
    }

    function findChildGroup(collection, expectedName) {
        var groupIndex;
        for (groupIndex = 0; groupIndex < collection.length; groupIndex++) {
            if (collection[groupIndex].name === expectedName) {
                return collection[groupIndex];
            }
        }
        return null;
    }

    function uniqueRootLayerName(documentRef) {
        var baseName = "Circular Infographic";
        var candidate = baseName;
        var suffix = 2;
        var found;
        do {
            found = false;
            var layerIndex;
            for (layerIndex = 0; layerIndex < documentRef.layers.length;
                layerIndex++) {
                if (documentRef.layers[layerIndex].name === candidate) {
                    found = true;
                    candidate = baseName + " " + suffix;
                    suffix++;
                    break;
                }
            }
        } while (found);
        return candidate;
    }

    function errorText(error) {
        if (error && typeof error.message !== "undefined") {
            return String(error.message);
        }
        return String(error);
    }

    function makeFailureResult(stage, error, cleanupError) {
        return {
            success: false,
            stage: stage,
            error: errorText(error),
            cleanupError: cleanupError ? errorText(cleanupError) : null,
            layer: null,
            categoryLayout: null,
            itemLayout: null,
            optimization: null
        };
    }

    var categoryAllocation;
    var itemLayoutInput;
    var pureValidationError;
    try {
        validateGeneratorConfiguration(configuration);
        var effectiveStartingAngle = configuration.startingAngleDegrees +
            configuration.rotationDegrees;
        finiteGeneratorNumber(effectiveStartingAngle,
            "Rotated Starting Angle");

        var categorySpecs = [];
        var categoryIndex;
        for (categoryIndex = 0;
            categoryIndex < configuration.categories.length;
            categoryIndex++) {
            var sourceCategory = configuration.categories[categoryIndex];
            var categorySpec = {
                name: sourceCategory.name,
                itemCount: sourceCategory.items.length
            };
            if (configuration.distributionMode === "manual") {
                categorySpec.angle = sourceCategory.angleDegrees;
            }
            categorySpecs.push(categorySpec);
        }

        categoryAllocation = calculateCategoryLayout(categorySpecs,
            configuration.distributionMode,
            configuration.categoryGapDegrees,
            effectiveStartingAngle);

        for (categoryIndex = 0; categoryIndex < categoryAllocation.length;
            categoryIndex++) {
            if (categoryAllocation[categoryIndex].endAngle -
                categoryAllocation[categoryIndex].startAngle >= 360) {
                throw new Error("A category label arc must span less than " +
                    "360 degrees.");
            }
        }

        itemLayoutInput = [];
        for (categoryIndex = 0;
            categoryIndex < configuration.categories.length;
            categoryIndex++) {
            sourceCategory = configuration.categories[categoryIndex];
            var allocatedCategory = categoryAllocation[categoryIndex];
            var itemInputs = [];
            var itemIndex;
            for (itemIndex = 0; itemIndex < sourceCategory.items.length;
                itemIndex++) {
                var sourceItem = sourceCategory.items[itemIndex];
                var itemInput = {
                    itemIndex: itemIndex + 1,
                    name: sourceItem.name
                };
                if (typeof sourceItem.manualAngle !== "undefined") {
                    itemInput.manualAngle = sourceItem.manualAngle +
                        configuration.rotationDegrees;
                }
                itemInputs.push(itemInput);
            }
            itemLayoutInput.push({
                categoryIndex: categoryIndex + 1,
                name: sourceCategory.name,
                startAngle: allocatedCategory.startAngle,
                endAngle: allocatedCategory.endAngle,
                items: itemInputs
            });
        }

        if (app.documents.length === 0) {
            throw new Error("Open an Illustrator document before generation.");
        }
    } catch (preflightError) {
        pureValidationError = preflightError;
    }
    if (pureValidationError) {
        return makeFailureResult("validation", pureValidationError, null);
    }

    var documentRef = app.activeDocument;
    var previousCoordinateSystem = app.coordinateSystem;
    var previousActiveLayer = documentRef.activeLayer;
    var rootLayer = null;
    var generatedCategoryGroups = [];
    var generatedItemsGroup = null;
    var generatedCenterCircle = null;
    var optimizationReport = null;
    var itemLayout;
    var itemRadiusMm;
    var generationError = null;
    var restorationError = null;
    var cleanupError = null;
    var centerMm;
    var pointsPerMm = 72 / 25.4;
    var categoryLayer;
    var itemsLayer;
    var centerLayer;

    try {
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        centerMm = artboardCenterInMillimeters(documentRef);
        app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;

        // Complete all data-dependent geometry validation before creating
        // the first Illustrator object.
        itemRadiusMm = configuration.outerRadiusMm +
            configuration.iconDistanceMm +
            configuration.itemAppearance.iconDiameterMm / 2;
        itemLayout = calculateItemLayout(itemLayoutInput, {
            centerXmm: centerMm.xMm,
            centerYmm: centerMm.yMm,
            itemRadiusMm: itemRadiusMm,
            itemGapDegrees: configuration.itemGapDegrees
        });

        rootLayer = documentRef.layers.add();
        rootLayer.name = uniqueRootLayerName(documentRef);
        categoryLayer = rootLayer.layers.add();
        categoryLayer.name = "01_Categories";
        itemsLayer = rootLayer.layers.add();
        itemsLayer.name = "02_Items";
        centerLayer = rootLayer.layers.add();
        centerLayer.name = "03_Center";

        var categoryIndex;
        for (categoryIndex = 0; categoryIndex < categoryAllocation.length;
            categoryIndex++) {
            var allocated = categoryAllocation[categoryIndex];
            var categoryConfig = configuration.categories[categoryIndex];
            var categoryGroup = categoryLayer.groupItems.add();
            categoryGroup.name = categoryGroupName(categoryIndex + 1,
                categoryConfig.name);
            generatedCategoryGroups.push(categoryGroup);

            documentRef.activeLayer = categoryLayer;
            var ringPath = drawRingSegment(
                centerMm.xMm * pointsPerMm,
                centerMm.yMm * pointsPerMm,
                configuration.outerRadiusMm,
                configuration.innerRadiusMm,
                allocated.startAngle,
                allocated.endAngle,
                categoryConfig.color
            );
            ringPath.name = "Arc";
            ringPath.move(categoryGroup, ElementPlacement.PLACEATEND);
        }

        documentRef.activeLayer = categoryLayer;
        var categoryLabelRoot = drawCategoryLabels(categoryAllocation, {
            mode: configuration.categoryLabels.mode,
            centerXmm: centerMm.xMm,
            centerYmm: centerMm.yMm,
            categoryArcRadiusMm: (configuration.outerRadiusMm +
                configuration.innerRadiusMm) / 2,
            radialOffsetMm: configuration.categoryLabels.radialOffsetMm,
            fontSizePt: configuration.categoryLabels.fontSizePt,
            textColor: configuration.categoryLabels.textColor,
            fontName: configuration.categoryLabels.fontName
        });

        for (categoryIndex = 0; categoryIndex < categoryAllocation.length;
            categoryIndex++) {
            allocated = categoryAllocation[categoryIndex];
            var expectedLabelGroupName = categoryGroupName(categoryIndex + 1,
                allocated.name);
            var labelCategoryGroup = findChildGroup(
                categoryLabelRoot.groupItems, expectedLabelGroupName);
            if (!labelCategoryGroup) {
                throw new Error("Category label group was not created for " +
                    allocated.name + ".");
            }
            labelCategoryGroup.move(generatedCategoryGroups[categoryIndex],
                ElementPlacement.PLACEATEND);
        }
        categoryLabelRoot.remove();

        documentRef.activeLayer = itemsLayer;
        generatedItemsGroup = drawItemLayouts(itemLayout,
            configuration.itemAppearance);

        if (configuration.optimization.enabled) {
            optimizationReport = optimizeItemLabelCollisions(itemLayout,
                generatedItemsGroup, {
                    centerXmm: centerMm.xMm,
                    centerYmm: centerMm.yMm,
                    collisionPaddingMm:
                        configuration.optimization.collisionPaddingMm,
                    adjustmentStepMm:
                        configuration.optimization.adjustmentStepMm,
                    maxRadialAdjustmentMm:
                        configuration.optimization.maxRadialAdjustmentMm,
                    maxIterations: configuration.optimization.maxIterations
                });
            if (!optimizationReport ||
                !(optimizationReport.unresolvedCollisions instanceof Array) ||
                typeof optimizationReport.unresolvedCollisionCount !== "number") {
                throw new Error("Layout optimization did not return a valid " +
                    "report.");
            }
            itemLayout = optimizationReport.adjustedLayout;
        } else {
            optimizationReport = {
                enabled: false,
                success: true,
                initialCollisionCount: 0,
                unresolvedCollisionCount: 0,
                detectedCollisions: [],
                adjustments: [],
                unresolvedCollisions: [],
                adjustedLayout: itemLayout
            };
        }

        documentRef.activeLayer = centerLayer;
        if (configuration.centerCircle.enabled) {
            generatedCenterCircle = drawCenterCircle(
                centerMm.xMm * pointsPerMm,
                centerMm.yMm * pointsPerMm,
                configuration.centerCircle.diameterMm,
                configuration.centerCircle.strokeWidthMm,
                configuration.centerCircle.strokeColor
            );
        }
    } catch (caughtGenerationError) {
        generationError = caughtGenerationError;
    } finally {
        try {
            documentRef.activeLayer = previousActiveLayer;
        } catch (activeLayerRestoreError) {
            restorationError = activeLayerRestoreError;
        }
        try {
            app.coordinateSystem = previousCoordinateSystem;
        } catch (coordinateRestoreError) {
            if (!restorationError) {
                restorationError = coordinateRestoreError;
            }
        }
    }

    if (generationError || restorationError) {
        if (rootLayer) {
            try {
                rootLayer.remove();
                rootLayer = null;
            } catch (layerCleanupError) {
                cleanupError = layerCleanupError;
            }
        }

        // Removing the generated layer can change Illustrator's active layer.
        try {
            documentRef.activeLayer = previousActiveLayer;
        } catch (secondActiveLayerRestoreError) {
            if (!restorationError) {
                restorationError = secondActiveLayerRestoreError;
            }
        }
        try {
            app.coordinateSystem = previousCoordinateSystem;
        } catch (secondCoordinateRestoreError) {
            if (!restorationError) {
                restorationError = secondCoordinateRestoreError;
            }
        }

        return makeFailureResult(
            generationError ? "generation" : "restoration",
            generationError || restorationError,
            cleanupError
        );
    }

    var itemCount = 0;
    var categoryIndex;
    for (categoryIndex = 0; categoryIndex < itemLayout.length;
        categoryIndex++) {
        itemCount += itemLayout[categoryIndex].items.length;
    }

    return {
        success: true,
        stage: "complete",
        layer: rootLayer,
        layers: {
            categories: categoryLayer,
            items: itemsLayer,
            center: centerLayer
        },
        categoryGroups: generatedCategoryGroups,
        itemsGroup: generatedItemsGroup,
        centerCircle: generatedCenterCircle,
        categoryLayout: categoryAllocation,
        itemLayout: itemLayout,
        optimization: optimizationReport,
        counts: {
            categories: categoryAllocation.length,
            items: itemCount
        },
        warnings: (optimizationReport.unresolvedCollisionCount > 0) ?
            ["Some item label collisions could not be resolved."] : []
    };
}


function createSampleInfographicConfiguration() {
    return {
        distributionMode: "proportional",
        categoryGapDegrees: 5,
        itemGapDegrees: 4,
        startingAngleDegrees: -90,
        rotationDegrees: 12,
        outerRadiusMm: 58,
        innerRadiusMm: 40,
        iconDistanceMm: 6,
        categories: [
            {
                name: "Research",
                color: [50, 105, 170],
                items: [
                    { name: "Collect data" },
                    { name: "Review findings" }
                ]
            },
            {
                name: "Planning",
                color: [55, 145, 125],
                items: [
                    { name: "Set priorities" },
                    { name: "Create roadmap", manualAngle: 90 },
                    { name: "Assign owners" }
                ]
            },
            {
                name: "Delivery",
                color: [220, 135, 55],
                items: [
                    { name: "Build solution" },
                    { name: "Review outcome" }
                ]
            }
        ],
        itemAppearance: {
            iconDiameterMm: 10,
            iconStrokeWidthMm: 0.6,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [224, 237, 249],
            textColor: [30, 40, 55],
            fontSizePt: 10,
            textOffsetMm: 3
        },
        categoryLabels: {
            mode: "curved",
            fontSizePt: 11,
            textColor: [35, 45, 60],
            radialOffsetMm: 4
        },
        optimization: {
            enabled: true,
            collisionPaddingMm: 0,
            adjustmentStepMm: 1,
            maxRadialAdjustmentMm: 12,
            maxIterations: 60
        },
        centerCircle: {
            enabled: true,
            diameterMm: 20,
            strokeWidthMm: 0.8,
            strokeColor: [55, 65, 80]
        }
    };
}
